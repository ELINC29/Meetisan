-- Migration 006 — Zones d'intervention et recherche textuelle
-- Mission 007 — LOT 4 + LOT 5 (pg_trgm, indexes full-text)
-- IMPORTANT : Ne jamais appliquer sans autorisation explicite sur la production.

-- ============================================================
-- LOT 4 — Politiques RLS complémentaires pour artisan_zones
-- ============================================================
-- Les politiques de base ont été créées dans la migration 005.
-- Ici on ajoute la gestion admin.

DROP POLICY IF EXISTS "artisan_zones_select_admins" ON public.artisan_zones;
CREATE POLICY "artisan_zones_select_admins"
  ON public.artisan_zones FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

-- ============================================================
-- LOT 5 — Extension pg_trgm pour la recherche floue
-- ============================================================
-- Permet la recherche par similarité de texte (typos, abréviations)
-- Note : pg_trgm est disponible sur Supabase sans configuration supplémentaire.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================
-- Indexes GIN pour recherche textuelle sur artisans
-- ============================================================

-- Index trgm sur full_name pour recherche floue par nom
CREATE INDEX IF NOT EXISTS artisans_full_name_trgm_idx
  ON public.artisans USING GIN (full_name gin_trgm_ops);

-- Index trgm sur bio
CREATE INDEX IF NOT EXISTS artisans_bio_trgm_idx
  ON public.artisans USING GIN (bio gin_trgm_ops);

-- Index trgm sur city
CREATE INDEX IF NOT EXISTS artisans_city_trgm_idx
  ON public.artisans USING GIN (city gin_trgm_ops);

-- Index trgm sur quartier
CREATE INDEX IF NOT EXISTS artisans_quartier_trgm_idx
  ON public.artisans USING GIN (quartier gin_trgm_ops);

-- ============================================================
-- Fonction de recherche artisans avec filtres multiples
-- ============================================================
-- Appelable depuis le client via RPC — respecte RLS (SECURITY INVOKER)
-- Les artisans non vérifiés sont inclus (c'est la RLS qui filtre).

CREATE OR REPLACE FUNCTION public.search_artisans(
  p_query          TEXT    DEFAULT NULL,
  p_city           TEXT    DEFAULT NULL,
  p_quartier       TEXT    DEFAULT NULL,
  p_subcategory_id UUID    DEFAULT NULL,
  p_is_available   BOOLEAN DEFAULT NULL,
  p_min_rating     NUMERIC DEFAULT NULL,
  p_max_price      NUMERIC DEFAULT NULL,
  p_lat            DECIMAL DEFAULT NULL,
  p_lon            DECIMAL DEFAULT NULL,
  p_radius_km      INTEGER DEFAULT 50,
  p_limit          INTEGER DEFAULT 20,
  p_offset         INTEGER DEFAULT 0
)
RETURNS TABLE (
  id               UUID,
  user_id          UUID,
  full_name        TEXT,
  phone            TEXT,
  city             TEXT,
  quartier         TEXT,
  bio              TEXT,
  rating_avg       NUMERIC,
  is_verified      BOOLEAN,
  verification_status TEXT,
  avatar_url       TEXT,
  is_available     BOOLEAN,
  base_price       NUMERIC,
  latitude         DECIMAL,
  longitude        DECIMAL,
  distance_km      NUMERIC,
  relevance_score  REAL
)
LANGUAGE plpgsql
SECURITY INVOKER
STABLE
AS $$
DECLARE
  v_query_normalized TEXT;
BEGIN
  -- Normalisation de la requête (minuscules, suppression des accents)
  v_query_normalized := lower(unaccent(coalesce(p_query, '')));

  RETURN QUERY
  WITH base AS (
    SELECT
      a.id,
      a.user_id,
      a.full_name,
      a.phone,
      a.city,
      a.quartier,
      a.bio,
      a.rating_avg,
      a.is_verified,
      a.verification_status,
      a.avatar_url,
      a.is_available,
      a.base_price,
      a.latitude,
      a.longitude,
      -- Distance (NULL si coordonnées absentes)
      CASE
        WHEN p_lat IS NOT NULL AND p_lon IS NOT NULL
          AND a.latitude IS NOT NULL AND a.longitude IS NOT NULL
        THEN
          ROUND(CAST(
            6371 * 2 * asin(sqrt(
              power(sin(radians((a.latitude  - p_lat) / 2)), 2) +
              cos(radians(p_lat)) * cos(radians(a.latitude)) *
              power(sin(radians((a.longitude - p_lon) / 2)), 2)
            ))
          AS NUMERIC), 2)
        ELSE NULL
      END AS distance_km,
      -- Score de pertinence textuelle
      CASE
        WHEN v_query_normalized = '' THEN 1.0
        ELSE
          GREATEST(
            COALESCE(similarity(lower(a.full_name), v_query_normalized), 0),
            COALESCE(similarity(lower(coalesce(a.bio, '')), v_query_normalized), 0) * 0.7,
            COALESCE(similarity(lower(coalesce(a.city, '')), v_query_normalized), 0) * 0.5
          )
      END AS relevance_score
    FROM public.artisans a
    WHERE
      -- Filtre texte : si requête non vide, seuil de similarité minimum
      (v_query_normalized = '' OR (
        similarity(lower(a.full_name), v_query_normalized) > 0.1 OR
        similarity(lower(coalesce(a.bio, '')), v_query_normalized) > 0.1 OR
        similarity(lower(coalesce(a.city, '')), v_query_normalized) > 0.1
      ))
      -- Filtres stricts
      AND (p_city        IS NULL OR lower(a.city)      = lower(p_city))
      AND (p_quartier    IS NULL OR lower(coalesce(a.quartier, '')) = lower(p_quartier))
      AND (p_is_available IS NULL OR a.is_available = p_is_available)
      AND (p_min_rating  IS NULL OR a.rating_avg >= p_min_rating)
      AND (p_max_price   IS NULL OR a.base_price  <= p_max_price)
      -- Filtre sous-catégorie (via jsonb)
      AND (p_subcategory_id IS NULL OR
           a.subcategories::jsonb @> jsonb_build_array(p_subcategory_id::text))
  )
  SELECT
    b.id, b.user_id, b.full_name, b.phone, b.city, b.quartier,
    b.bio, b.rating_avg, b.is_verified, b.verification_status,
    b.avatar_url, b.is_available, b.base_price,
    b.latitude, b.longitude,
    b.distance_km,
    b.relevance_score::REAL
  FROM base b
  WHERE
    -- Filtre rayon géographique
    (p_lat IS NULL OR p_lon IS NULL
      OR b.distance_km IS NULL
      OR b.distance_km <= p_radius_km)
  ORDER BY
    -- Priorité : artisans disponibles d'abord
    b.is_available DESC,
    -- Puis par proximité si coordonnées disponibles
    CASE WHEN b.distance_km IS NOT NULL THEN b.distance_km ELSE 9999 END ASC,
    -- Puis par pertinence textuelle
    b.relevance_score DESC,
    -- Enfin par note
    b.rating_avg DESC NULLS LAST
  LIMIT  p_limit
  OFFSET p_offset;
END;
$$;

-- Droits d'exécution : tous les utilisateurs authentifiés + anonymes
GRANT EXECUTE ON FUNCTION public.search_artisans TO authenticated, anon;

-- ============================================================
-- Fonction utilitaire : artisans par zone
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_artisans_in_zone(
  p_location_id  TEXT,
  p_limit        INTEGER DEFAULT 20,
  p_offset       INTEGER DEFAULT 0
)
RETURNS SETOF public.artisans
LANGUAGE plpgsql
SECURITY INVOKER
STABLE
AS $$
BEGIN
  RETURN QUERY
  SELECT a.*
  FROM public.artisans a
  WHERE a.city = (SELECT name FROM public.ci_locations WHERE id = p_location_id)
     OR a.quartier = (SELECT name FROM public.ci_locations WHERE id = p_location_id)
     OR EXISTS (
       SELECT 1 FROM public.artisan_zones az
       WHERE az.artisan_id = a.id AND az.location_id = p_location_id
     )
  ORDER BY a.rating_avg DESC NULLS LAST, a.is_available DESC
  LIMIT p_limit OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_artisans_in_zone TO authenticated, anon;
