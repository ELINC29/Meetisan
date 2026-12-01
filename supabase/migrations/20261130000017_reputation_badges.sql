-- Migration 017 — Moteur de réputation Bayésien + Badges professionnels
-- Mission 010
-- NE PAS appliquer sur la production sans autorisation explicite.

-- ===================================================================
-- 1. TABLE badge_definitions
-- Référentiel des badges configurables par l'administrateur.
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.badge_definitions (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT        NOT NULL UNIQUE,
  label           TEXT        NOT NULL,
  description     TEXT,
  icon            TEXT        NOT NULL DEFAULT '🏅',
  category        TEXT        NOT NULL DEFAULT 'quality'
                              CHECK (category IN ('identity','experience','quality','reliability')),
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  sort_order      INTEGER     NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_badge_definitions_code ON public.badge_definitions (code);

-- Données initiales : 9 types de badges
INSERT INTO public.badge_definitions (code, label, description, icon, category, sort_order) VALUES
  ('identity_verified',    'Identité vérifiée',      'Identité et documents professionnels validés par MEETISAN.',           '✅', 'identity',    1),
  ('new_talent',           'Nouveau talent',         'Artisan récemment inscrit avec un profil soigné et de bons débuts.',   '🌟', 'experience',  2),
  ('experienced_artisan',  'Artisan expérimenté',    '20+ missions réalisées avec satisfaction.',                             '💼', 'experience',  3),
  ('confirmed_artisan',    'Artisan confirmé',       '50+ missions et une note moyenne ≥ 4,2.',                              '🔖', 'experience',  4),
  ('excellence',           'Excellence',             '100+ missions, note ≥ 4,5 et taux de recommandation ≥ 90 %.',          '🏆', 'quality',     5),
  ('meetisan_expert',      'Expert MEETISAN',        '200+ missions, note ≥ 4,7 — partenaire de référence.',                 '💎', 'quality',     6),
  ('punctuality',          'Ponctualité',            'Taux de ponctualité ≥ 90 % sur les 20 dernières missions.',             '⏰', 'reliability', 7),
  ('reactivity',           'Réactivité',             'Temps de réponse moyen inférieur à 2h.',                               '⚡', 'reliability', 8),
  ('recommended',          'Recommandé',             'Taux de recommandation ≥ 95 % sur au moins 10 avis.',                  '👍', 'quality',     9)
ON CONFLICT (code) DO UPDATE SET
  label       = EXCLUDED.label,
  description = EXCLUDED.description,
  icon        = EXCLUDED.icon,
  category    = EXCLUDED.category,
  sort_order  = EXCLUDED.sort_order;

-- ===================================================================
-- 2. TABLE artisan_badges
-- Badges attribués aux artisans.
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.artisan_badges (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id      UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  badge_code      TEXT        NOT NULL REFERENCES public.badge_definitions(code) ON DELETE CASCADE,
  awarded_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at      TIMESTAMPTZ,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  awarded_by      TEXT        NOT NULL DEFAULT 'system' CHECK (awarded_by IN ('system','admin')),
  CONSTRAINT uq_artisan_badge UNIQUE (artisan_id, badge_code)
);

CREATE INDEX IF NOT EXISTS idx_artisan_badges_artisan_id ON public.artisan_badges (artisan_id, is_active);
CREATE INDEX IF NOT EXISTS idx_artisan_badges_code       ON public.artisan_badges (badge_code, is_active);

-- ===================================================================
-- 3. TABLE reputation_snapshots
-- Historique quotidien des métriques de réputation par artisan.
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.reputation_snapshots (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id      UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  snapshot_date   DATE        NOT NULL DEFAULT CURRENT_DATE,
  rating_avg      NUMERIC(3,2),
  reviews_count   INTEGER     NOT NULL DEFAULT 0,
  recommendation_rate INTEGER NOT NULL DEFAULT 0,
  jobs_count      INTEGER     NOT NULL DEFAULT 0,
  badge_primary   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_reputation_snapshot UNIQUE (artisan_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_reputation_snapshots_artisan ON public.reputation_snapshots (artisan_id, snapshot_date DESC);

-- ===================================================================
-- 4. FONCTION calculate_artisan_reputation
-- Moteur de réputation Bayésien.
-- Moyenne Bayésienne : (C × m + Σ notes) / (C + n)
--   C = paramètre de confiance (10 avis)
--   m = moyenne globale de la plateforme
-- Met à jour artisans.rating_avg, reviews_count, recommendation_rate,
-- jobs_count, et badgr principal.
-- Utilise le flag de session pour contourner protect_artisan_readonly_fields.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.calculate_artisan_reputation(
  p_artisan_id UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_n                 INT;
  v_sum_rating        NUMERIC;
  v_recommend_count   INT;
  v_global_avg        NUMERIC;
  v_bayesian_avg      NUMERIC;
  v_recommendation_rt INT;
  v_jobs_count        INT;
  v_primary_badge     TEXT;
  C                   CONSTANT NUMERIC := 10; -- paramètre confiance
BEGIN
  -- Comptage avis publiés
  SELECT
    COUNT(*),
    COALESCE(SUM(rating), 0),
    COUNT(*) FILTER (WHERE would_recommend = TRUE)
  INTO v_n, v_sum_rating, v_recommend_count
  FROM public.reviews
  WHERE artisan_id = p_artisan_id AND status = 'published';

  -- Moyenne globale plateforme
  SELECT COALESCE(AVG(rating), 3.5)
  INTO v_global_avg
  FROM public.reviews
  WHERE status = 'published';

  -- Moyenne Bayésienne
  IF v_n > 0 THEN
    v_bayesian_avg := (C * v_global_avg + v_sum_rating) / (C + v_n);
  ELSE
    v_bayesian_avg := NULL;
  END IF;

  -- Taux de recommandation
  IF v_n > 0 THEN
    v_recommendation_rt := ROUND((v_recommend_count::NUMERIC / v_n) * 100)::INT;
  ELSE
    v_recommendation_rt := 0;
  END IF;

  -- Nombre de missions terminées
  SELECT COUNT(*) INTO v_jobs_count
  FROM public.bookings
  WHERE artisan_id = p_artisan_id AND status IN ('completed', 'closed');

  -- Badge principal (hiérarchie)
  SELECT badge_code INTO v_primary_badge
  FROM public.artisan_badges
  WHERE artisan_id = p_artisan_id AND is_active = TRUE
  ORDER BY (
    CASE badge_code
      WHEN 'meetisan_expert'   THEN 1
      WHEN 'excellence'        THEN 2
      WHEN 'confirmed_artisan' THEN 3
      WHEN 'experienced_artisan' THEN 4
      WHEN 'identity_verified' THEN 5
      ELSE 10
    END
  )
  LIMIT 1;

  -- Mise à jour artisans avec contournement du trigger
  PERFORM set_config('app.reputation_update', 'true', true);

  UPDATE public.artisans
  SET
    rating_avg          = v_bayesian_avg,
    reviews_count       = v_n,
    recommendation_rate = v_recommendation_rt,
    jobs_count          = v_jobs_count,
    badge               = v_primary_badge
  WHERE id = p_artisan_id;

  PERFORM set_config('app.reputation_update', 'false', true);

  -- Snapshot quotidien (upsert)
  INSERT INTO public.reputation_snapshots (
    artisan_id, snapshot_date, rating_avg, reviews_count,
    recommendation_rate, jobs_count, badge_primary
  ) VALUES (
    p_artisan_id, CURRENT_DATE,
    v_bayesian_avg, v_n, v_recommendation_rt, v_jobs_count, v_primary_badge
  )
  ON CONFLICT (artisan_id, snapshot_date) DO UPDATE SET
    rating_avg          = EXCLUDED.rating_avg,
    reviews_count       = EXCLUDED.reviews_count,
    recommendation_rate = EXCLUDED.recommendation_rate,
    jobs_count          = EXCLUDED.jobs_count,
    badge_primary       = EXCLUDED.badge_primary;

  RETURN jsonb_build_object(
    'artisan_id',         p_artisan_id,
    'bayesian_avg',       v_bayesian_avg,
    'reviews_count',      v_n,
    'recommendation_rate', v_recommendation_rt,
    'jobs_count',         v_jobs_count,
    'primary_badge',      v_primary_badge
  );
END;
$$;

REVOKE ALL ON FUNCTION public.calculate_artisan_reputation(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.calculate_artisan_reputation(UUID) TO service_role;

-- ===================================================================
-- 5a. PROCÉDURE _upsert_artisan_badge (helper interne)
-- Insère ou met à jour un badge pour un artisan donné.
-- Définie avant award_artisan_badges qui l'appelle.
-- ===================================================================

CREATE OR REPLACE PROCEDURE public._upsert_artisan_badge(
  p_artisan_id UUID,
  p_code       TEXT,
  p_active     BOOLEAN
) LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
BEGIN
  IF p_active THEN
    INSERT INTO public.artisan_badges (artisan_id, badge_code, awarded_by)
    VALUES (p_artisan_id, p_code, 'system')
    ON CONFLICT (artisan_id, badge_code) DO UPDATE SET
      is_active  = TRUE,
      revoked_at = NULL,
      awarded_at = CASE WHEN artisan_badges.is_active = FALSE THEN now() ELSE artisan_badges.awarded_at END;
  ELSE
    UPDATE public.artisan_badges
    SET is_active = FALSE, revoked_at = now()
    WHERE artisan_id = p_artisan_id AND badge_code = p_code AND is_active = TRUE;
  END IF;
END;
$$;

REVOKE ALL ON PROCEDURE public._upsert_artisan_badge(UUID, TEXT, BOOLEAN) FROM PUBLIC;

-- ===================================================================
-- 5b. FONCTION award_artisan_badges
-- Évalue les critères d'attribution et révocation automatique.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.award_artisan_badges(
  p_artisan_id UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_artisan      public.artisans%ROWTYPE;
  v_avg_criteria NUMERIC;
BEGIN
  SELECT * INTO v_artisan FROM public.artisans WHERE id = p_artisan_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'artisan_not_found');
  END IF;

  -- Critères ponctualité (avg score 'punctuality' sur avis publiés)
  SELECT COALESCE(AVG(rc.score), 0) INTO v_avg_criteria
  FROM public.review_criteria rc
  JOIN public.reviews r ON r.id = rc.review_id
  WHERE r.artisan_id = p_artisan_id
    AND r.status = 'published'
    AND rc.criterion = 'punctuality'
    AND r.published_at > now() - INTERVAL '180 days';

  -- identity_verified
  CALL public._upsert_artisan_badge(p_artisan_id, 'identity_verified', v_artisan.is_verified = TRUE);

  -- new_talent : inscrit < 90 jours, pas encore experienced
  CALL public._upsert_artisan_badge(p_artisan_id, 'new_talent',
    v_artisan.jobs_count < 20
    AND v_artisan.created_at > now() - INTERVAL '90 days');

  -- experienced_artisan : 20+ missions
  CALL public._upsert_artisan_badge(p_artisan_id, 'experienced_artisan', v_artisan.jobs_count >= 20);

  -- confirmed_artisan : 50+ missions, note >= 4.2
  CALL public._upsert_artisan_badge(p_artisan_id, 'confirmed_artisan',
    v_artisan.jobs_count >= 50
    AND COALESCE(v_artisan.rating_avg, 0) >= 4.2);

  -- excellence : 100+ missions, note >= 4.5, recommandation >= 90%
  CALL public._upsert_artisan_badge(p_artisan_id, 'excellence',
    v_artisan.jobs_count >= 100
    AND COALESCE(v_artisan.rating_avg, 0) >= 4.5
    AND v_artisan.recommendation_rate >= 90);

  -- meetisan_expert : 200+ missions, note >= 4.7
  CALL public._upsert_artisan_badge(p_artisan_id, 'meetisan_expert',
    v_artisan.jobs_count >= 200
    AND COALESCE(v_artisan.rating_avg, 0) >= 4.7);

  -- punctuality : avg score ponctualité >= 4.5 (20 dernières missions)
  CALL public._upsert_artisan_badge(p_artisan_id, 'punctuality', v_avg_criteria >= 4.5);

  -- reactivity : temps de réponse <= 2h
  CALL public._upsert_artisan_badge(p_artisan_id, 'reactivity',
    v_artisan.response_time_hours IS NOT NULL
    AND v_artisan.response_time_hours <= 2.0);

  -- recommended : recommandation >= 95%, 10+ avis
  CALL public._upsert_artisan_badge(p_artisan_id, 'recommended',
    v_artisan.reviews_count >= 10
    AND v_artisan.recommendation_rate >= 95);

  RETURN jsonb_build_object('success', true, 'artisan_id', p_artisan_id);
END;
$$;

REVOKE ALL ON FUNCTION public.award_artisan_badges(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.award_artisan_badges(UUID) TO service_role;

-- ===================================================================
-- 6. FONCTION update_reputation_after_review
-- Trigger : calcule réputation + badges après publication d'un avis.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.update_reputation_after_review()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
BEGIN
  -- Déclenché lors de la publication (statut → published)
  IF NEW.status = 'published' AND (OLD.status IS NULL OR OLD.status <> 'published') THEN
    PERFORM public.calculate_artisan_reputation(NEW.artisan_id);
    PERFORM public.award_artisan_badges(NEW.artisan_id);
  END IF;
  -- Déclenché lors de la dépublication (retrait → recalcul)
  IF OLD.status = 'published' AND NEW.status <> 'published' THEN
    PERFORM public.calculate_artisan_reputation(NEW.artisan_id);
    PERFORM public.award_artisan_badges(NEW.artisan_id);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.update_reputation_after_review() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_reputation_update ON public.reviews;
CREATE TRIGGER trg_reputation_update
  AFTER INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_reputation_after_review();

-- ===================================================================
-- 7. FUNCTION get_artisan_public_profile
-- Profil public enrichi avec réputation, badges et avis récents.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.get_artisan_public_profile(
  p_artisan_id UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_artisan   public.artisans%ROWTYPE;
  v_badges    JSONB;
  v_reviews   JSONB;
  v_criteria  JSONB;
BEGIN
  SELECT * INTO v_artisan FROM public.artisans WHERE id = p_artisan_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  -- Badges actifs
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'code',      ab.badge_code,
      'label',     bd.label,
      'icon',      bd.icon,
      'category',  bd.category,
      'awarded_at', ab.awarded_at
    ) ORDER BY bd.sort_order
  ), '[]'::JSONB)
  INTO v_badges
  FROM public.artisan_badges ab
  JOIN public.badge_definitions bd ON bd.code = ab.badge_code
  WHERE ab.artisan_id = p_artisan_id AND ab.is_active = TRUE AND bd.is_active = TRUE;

  -- 5 avis récents publiés
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id',              r.id,
      'rating',          r.rating,
      'title',           r.title,
      'body',            r.body,
      'would_recommend', r.would_recommend,
      'published_at',    r.published_at,
      'response',        (
        SELECT jsonb_build_object('body', rr.body, 'created_at', rr.created_at)
        FROM public.review_responses rr
        WHERE rr.review_id = r.id AND rr.is_hidden = FALSE
        LIMIT 1
      )
    ) ORDER BY r.published_at DESC
  ), '[]'::JSONB)
  INTO v_reviews
  FROM public.reviews r
  WHERE r.artisan_id = p_artisan_id AND r.status = 'published'
  LIMIT 5;

  -- Moyennes critères
  SELECT COALESCE(jsonb_build_object(
    'quality',       ROUND(AVG(rc.score) FILTER (WHERE rc.criterion = 'quality'), 1),
    'punctuality',   ROUND(AVG(rc.score) FILTER (WHERE rc.criterion = 'punctuality'), 1),
    'communication', ROUND(AVG(rc.score) FILTER (WHERE rc.criterion = 'communication'), 1),
    'value',         ROUND(AVG(rc.score) FILTER (WHERE rc.criterion = 'value'), 1)
  ), '{}'::JSONB)
  INTO v_criteria
  FROM public.review_criteria rc
  JOIN public.reviews r ON r.id = rc.review_id
  WHERE r.artisan_id = p_artisan_id AND r.status = 'published';

  RETURN jsonb_build_object(
    'found',              true,
    'id',                 v_artisan.id,
    'full_name',          v_artisan.full_name,
    'bio',                v_artisan.bio,
    'avatar_url',         v_artisan.avatar_url,
    'city',               v_artisan.city,
    'is_verified',        v_artisan.is_verified,
    'is_available',       v_artisan.is_available,
    'base_price',         v_artisan.base_price,
    'plan',               v_artisan.plan,
    'rating_avg',         v_artisan.rating_avg,
    'reviews_count',      v_artisan.reviews_count,
    'recommendation_rate', v_artisan.recommendation_rate,
    'completion_rate',    v_artisan.completion_rate,
    'response_time_hours', v_artisan.response_time_hours,
    'jobs_count',         v_artisan.jobs_count,
    'badges',             v_badges,
    'recent_reviews',     v_reviews,
    'criteria_avg',       v_criteria
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_artisan_public_profile(UUID) TO authenticated, anon;
REVOKE ALL ON FUNCTION public.get_artisan_public_profile(UUID) FROM PUBLIC;

-- ===================================================================
-- 8. FONCTION get_artisan_reviews_dashboard
-- Tableau de bord avis pour l'artisan connecté.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.get_artisan_reviews_dashboard()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_artisan_id UUID;
  v_artisan    public.artisans%ROWTYPE;
  v_reviews    JSONB;
  v_criteria   JSONB;
  v_badges     JSONB;
BEGIN
  SELECT a.id, a.* INTO v_artisan_id, v_artisan
  FROM public.artisans a WHERE a.user_id = auth.uid();

  IF v_artisan_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'not_an_artisan');
  END IF;

  -- Tous les avis publiés avec critères + réponse
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id',              r.id,
      'rating',          r.rating,
      'title',           r.title,
      'body',            r.body,
      'would_recommend', r.would_recommend,
      'published_at',    r.published_at,
      'booking_id',      r.booking_id,
      'my_response',     (
        SELECT jsonb_build_object('id', rr.id, 'body', rr.body, 'created_at', rr.created_at)
        FROM public.review_responses rr
        WHERE rr.review_id = r.id LIMIT 1
      )
    ) ORDER BY r.published_at DESC
  ), '[]'::JSONB)
  INTO v_reviews
  FROM public.reviews r
  WHERE r.artisan_id = v_artisan_id AND r.status = 'published';

  -- Moyennes critères
  SELECT COALESCE(jsonb_build_object(
    'quality',       ROUND(AVG(rc.score) FILTER (WHERE rc.criterion = 'quality'), 2),
    'punctuality',   ROUND(AVG(rc.score) FILTER (WHERE rc.criterion = 'punctuality'), 2),
    'communication', ROUND(AVG(rc.score) FILTER (WHERE rc.criterion = 'communication'), 2),
    'value',         ROUND(AVG(rc.score) FILTER (WHERE rc.criterion = 'value'), 2)
  ), '{}'::JSONB)
  INTO v_criteria
  FROM public.review_criteria rc
  JOIN public.reviews r ON r.id = rc.review_id
  WHERE r.artisan_id = v_artisan_id AND r.status = 'published';

  -- Badges actifs
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'code',     ab.badge_code,
      'label',    bd.label,
      'icon',     bd.icon,
      'awarded_at', ab.awarded_at
    ) ORDER BY bd.sort_order
  ), '[]'::JSONB)
  INTO v_badges
  FROM public.artisan_badges ab
  JOIN public.badge_definitions bd ON bd.code = ab.badge_code
  WHERE ab.artisan_id = v_artisan_id AND ab.is_active = TRUE;

  RETURN jsonb_build_object(
    'success',            true,
    'artisan_id',         v_artisan_id,
    'rating_avg',         v_artisan.rating_avg,
    'reviews_count',      v_artisan.reviews_count,
    'recommendation_rate', v_artisan.recommendation_rate,
    'completion_rate',    v_artisan.completion_rate,
    'response_time_hours', v_artisan.response_time_hours,
    'jobs_count',         v_artisan.jobs_count,
    'reviews',            v_reviews,
    'criteria_avg',       v_criteria,
    'badges',             v_badges
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_artisan_reviews_dashboard() TO authenticated;
REVOKE ALL ON FUNCTION public.get_artisan_reviews_dashboard() FROM PUBLIC;

-- ===================================================================
-- 9. RLS — badge_definitions (lecture publique)
-- ===================================================================

ALTER TABLE public.badge_definitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "badge_definitions_select_all" ON public.badge_definitions;
CREATE POLICY "badge_definitions_select_all" ON public.badge_definitions
  FOR SELECT USING (is_active = TRUE);

-- ===================================================================
-- 10. RLS — artisan_badges (lecture publique badges actifs)
-- ===================================================================

ALTER TABLE public.artisan_badges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "artisan_badges_select_public" ON public.artisan_badges;
CREATE POLICY "artisan_badges_select_public" ON public.artisan_badges
  FOR SELECT USING (is_active = TRUE);

-- ===================================================================
-- 11. RLS — reputation_snapshots (artisan ou admin)
-- ===================================================================

ALTER TABLE public.reputation_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reputation_snapshots_select_own" ON public.reputation_snapshots;
CREATE POLICY "reputation_snapshots_select_own" ON public.reputation_snapshots
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.artisans a WHERE a.id = artisan_id AND a.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE)
  );

-- ===================================================================
-- RÉCAPITULATIF
-- • Tables : badge_definitions (9 badges seed), artisan_badges,
--   reputation_snapshots
-- • Moteur Bayésien : calculate_artisan_reputation (C=10)
-- • Attribution badges : award_artisan_badges (9 critères)
-- • Trigger : trg_reputation_update (après publication d'un avis)
-- • RPC publics : get_artisan_public_profile, get_artisan_reviews_dashboard
-- • RLS PERMISSIVE sur toutes les nouvelles tables
-- ===================================================================
