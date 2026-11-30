-- Migration 005 — Référentiel géographique ivoirien
-- Mission 007 — LOT 2 — Géolocalisation et découverte des artisans
-- IMPORTANT : Ne jamais appliquer sans autorisation explicite sur la production.

-- ============================================================
-- TABLE : ci_locations — Référentiel géographique
-- ============================================================
-- Stocke les lieux côte d'ivoiriens (pays, districts, communes, quartiers, villes)
-- pour les listes déroulantes et la validation des saisies.

CREATE TABLE IF NOT EXISTS public.ci_locations (
  id              TEXT PRIMARY KEY,
  type            TEXT NOT NULL CHECK (type IN ('pays','district','region','departement','ville','commune','quartier','localite')),
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL,
  parent_id       TEXT REFERENCES public.ci_locations(id) ON DELETE SET NULL,
  latitude        DECIMAL(10, 7),
  longitude       DECIMAL(10, 7),
  aliases         TEXT[] DEFAULT '{}',
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  display_order   INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ci_locations_parent_id_idx ON public.ci_locations(parent_id);
CREATE INDEX IF NOT EXISTS ci_locations_type_idx ON public.ci_locations(type);
CREATE INDEX IF NOT EXISTS ci_locations_slug_idx ON public.ci_locations(slug);
CREATE INDEX IF NOT EXISTS ci_locations_is_active_idx ON public.ci_locations(is_active);

-- RLS : table publique en lecture (données géographiques non sensibles)
ALTER TABLE public.ci_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ci_locations_select_all" ON public.ci_locations;
CREATE POLICY "ci_locations_select_all"
  ON public.ci_locations FOR SELECT
  USING (is_active = TRUE);

-- Seul le service_role (backend / Edge Functions) peut modifier les lieux
DROP POLICY IF EXISTS "ci_locations_insert_service_role" ON public.ci_locations;
CREATE POLICY "ci_locations_insert_service_role"
  ON public.ci_locations FOR INSERT
  WITH CHECK (current_role = 'service_role');

DROP POLICY IF EXISTS "ci_locations_update_service_role" ON public.ci_locations;
CREATE POLICY "ci_locations_update_service_role"
  ON public.ci_locations FOR UPDATE
  USING (current_role = 'service_role');

-- ============================================================
-- TABLE : artisan_zones — Zones d'intervention des artisans
-- ============================================================
-- Un artisan peut couvrir plusieurs communes / quartiers
-- LOT 4 complétera cette table avec les colonnes de coordonnées

CREATE TABLE IF NOT EXISTS public.artisan_zones (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id      UUID NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  location_id     TEXT NOT NULL REFERENCES public.ci_locations(id) ON DELETE CASCADE,
  radius_km       INTEGER DEFAULT 5 CHECK (radius_km >= 1 AND radius_km <= 100),
  is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(artisan_id, location_id)
);

CREATE INDEX IF NOT EXISTS artisan_zones_artisan_id_idx ON public.artisan_zones(artisan_id);
CREATE INDEX IF NOT EXISTS artisan_zones_location_id_idx ON public.artisan_zones(location_id);

ALTER TABLE public.artisan_zones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "artisan_zones_select_all" ON public.artisan_zones;
CREATE POLICY "artisan_zones_select_all"
  ON public.artisan_zones FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "artisan_zones_manage_own" ON public.artisan_zones;
CREATE POLICY "artisan_zones_manage_own"
  ON public.artisan_zones FOR ALL
  USING (
    artisan_id IN (
      SELECT id FROM public.artisans WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    artisan_id IN (
      SELECT id FROM public.artisans WHERE user_id = auth.uid()
    )
  );

-- ============================================================
-- Colonnes de coordonnées sur la table artisans
-- ============================================================
-- Permet la recherche de proximité côté serveur (LOT 5)

ALTER TABLE public.artisans
  ADD COLUMN IF NOT EXISTS latitude  DECIMAL(10, 7),
  ADD COLUMN IF NOT EXISTS longitude DECIMAL(10, 7),
  ADD COLUMN IF NOT EXISTS location_precision TEXT
    CHECK (location_precision IN ('exact','approximate','commune','quartier'))
    DEFAULT 'commune';

-- Index spatial simple (sans PostGIS pour la version initiale)
-- Un index sur les colonnes individuelles suffira pour des filtres par boîte englobante
CREATE INDEX IF NOT EXISTS artisans_latitude_idx  ON public.artisans(latitude) WHERE latitude IS NOT NULL;
CREATE INDEX IF NOT EXISTS artisans_longitude_idx ON public.artisans(longitude) WHERE longitude IS NOT NULL;

-- ============================================================
-- Données initiales — Référentiel géographique minimal
-- (synchronisé avec src/data/geography.ts)
-- ============================================================

INSERT INTO public.ci_locations (id, type, name, slug, parent_id, latitude, longitude, aliases, is_active, display_order)
VALUES
  -- Pays
  ('ci', 'pays', 'Côte d''Ivoire', 'cote-divoire', NULL, 7.5399, -5.5471, '{"CI","Ivory Coast"}', TRUE, 1),

  -- Districts
  ('district-abidjan',      'district', 'District Autonome d''Abidjan',    'district-abidjan',       'ci', 5.3600, -4.0083, '{"Grand Abidjan","Abidjan"}', TRUE, 1),
  ('district-yamoussoukro', 'district', 'District Autonome de Yamoussoukro','district-yamoussoukro',  'ci', 6.8276, -5.2893, '{}', TRUE, 2),
  ('district-bas-sassandra','district', 'District du Bas-Sassandra',        'district-bas-sassandra', 'ci', NULL,   NULL,    '{}', TRUE, 3),
  ('district-vallee-bandama','district','District de la Vallée du Bandama', 'district-vallee-bandama','ci', NULL,   NULL,    '{}', TRUE, 4),

  -- Communes d'Abidjan
  ('commune-cocody',       'commune', 'Cocody',       'cocody',       'district-abidjan', 5.3680, -3.9671, '{}', TRUE,  1),
  ('commune-yopougon',     'commune', 'Yopougon',     'yopougon',     'district-abidjan', 5.3561, -4.0802, '{}', TRUE,  2),
  ('commune-abobo',        'commune', 'Abobo',        'abobo',        'district-abidjan', 5.4221, -4.0100, '{}', TRUE,  3),
  ('commune-adjame',       'commune', 'Adjamé',       'adjame',       'district-abidjan', 5.3697, -4.0229, '{}', TRUE,  4),
  ('commune-plateau',      'commune', 'Plateau',      'plateau',      'district-abidjan', 5.3202, -4.0168, '{}', TRUE,  5),
  ('commune-marcory',      'commune', 'Marcory',      'marcory',      'district-abidjan', 5.3011, -3.9981, '{}', TRUE,  6),
  ('commune-treichville',  'commune', 'Treichville',  'treichville',  'district-abidjan', 5.2978, -4.0127, '{}', TRUE,  7),
  ('commune-koumassi',     'commune', 'Koumassi',     'koumassi',     'district-abidjan', 5.2967, -3.9719, '{}', TRUE,  8),
  ('commune-port-bouet',   'commune', 'Port-Bouët',   'port-bouet',   'district-abidjan', 5.2592, -3.9341, '{}', TRUE,  9),
  ('commune-attecoube',    'commune', 'Attécoubé',    'attecoube',    'district-abidjan', 5.3511, -4.0442, '{}', TRUE, 10),
  ('commune-bingerville',  'commune', 'Bingerville',  'bingerville',  'district-abidjan', 5.3494, -3.8853, '{}', TRUE, 11),
  ('commune-anyama',       'commune', 'Anyama',       'anyama',       'district-abidjan', 5.5000, -4.0500, '{}', TRUE, 12),
  ('commune-songon',       'commune', 'Songon',       'songon',       'district-abidjan', 5.3833, -4.2167, '{}', TRUE, 13),
  ('commune-grand-bassam', 'commune', 'Grand-Bassam', 'grand-bassam', 'district-abidjan', 5.1992, -3.7472, '{}', TRUE, 14),

  -- Quartiers de Cocody
  ('q-angre',          'quartier', 'Angré',         'angre',         'commune-cocody', NULL, NULL, '{}', TRUE, 1),
  ('q-2plateaux',      'quartier', '2 Plateaux',    '2-plateaux',    'commune-cocody', NULL, NULL, '{"Deux Plateaux","Les Plateaux"}', TRUE, 2),
  ('q-riviera',        'quartier', 'Riviera',       'riviera',       'commune-cocody', NULL, NULL, '{}', TRUE, 3),
  ('q-cocody-centre',  'quartier', 'Cocody Centre', 'cocody-centre', 'commune-cocody', NULL, NULL, '{}', TRUE, 4),
  ('q-danga',          'quartier', 'Danga',         'danga',         'commune-cocody', NULL, NULL, '{}', TRUE, 5),
  ('q-palmeraie',      'quartier', 'Palmeraie',     'palmeraie',     'commune-cocody', NULL, NULL, '{}', TRUE, 6),
  ('q-williamsville',  'quartier', 'Williamsville', 'williamsville', 'commune-cocody', NULL, NULL, '{}', TRUE, 7),

  -- Quartiers de Yopougon
  ('q-siporex',       'quartier', 'Siporex',     'siporex',     'commune-yopougon', NULL, NULL, '{}', TRUE, 1),
  ('q-wassakara',     'quartier', 'Wassakara',   'wassakara',   'commune-yopougon', NULL, NULL, '{}', TRUE, 2),
  ('q-toits-rouges',  'quartier', 'Toits Rouges','toits-rouges','commune-yopougon', NULL, NULL, '{}', TRUE, 3),
  ('q-koute',         'quartier', 'Kouté',       'koute',       'commune-yopougon', NULL, NULL, '{}', TRUE, 4),
  ('q-niangon',       'quartier', 'Niangon',     'niangon',     'commune-yopougon', NULL, NULL, '{}', TRUE, 5),
  ('q-selmer',        'quartier', 'Selmer',      'selmer',      'commune-yopougon', NULL, NULL, '{}', TRUE, 6),

  -- Villes secondaires
  ('ville-bouake',       'ville', 'Bouaké',     'bouake',      'district-vallee-bandama', 7.6906,  -5.0303, '{}', TRUE, 1),
  ('ville-yamoussoukro', 'ville', 'Yamoussoukro','yamoussoukro','district-yamoussoukro',   6.8276,  -5.2893, '{}', TRUE, 2),
  ('ville-daloa',        'ville', 'Daloa',      'daloa',       'ci',                       6.8742,  -6.4502, '{}', TRUE, 3),
  ('ville-san-pedro',    'ville', 'San-Pédro',  'san-pedro',   'district-bas-sassandra',   4.7489,  -6.6361, '{}', TRUE, 4),
  ('ville-korhogo',      'ville', 'Korhogo',    'korhogo',     'ci',                       9.4580,  -5.6294, '{}', TRUE, 5),
  ('ville-man',          'ville', 'Man',        'man',         'ci',                       7.4126,  -7.5536, '{}', TRUE, 6),
  ('ville-gagnoa',       'ville', 'Gagnoa',     'gagnoa',      'ci',                       6.1322,  -5.9502, '{}', TRUE, 7)

ON CONFLICT (id) DO NOTHING;
