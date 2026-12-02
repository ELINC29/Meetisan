-- Migration 016 — Avis, réputation, qualité, confiance
-- Mission 010
-- NE PAS appliquer sur la production sans autorisation explicite.

-- ===================================================================
-- 0. PATCH protect_artisan_readonly_fields
-- Autorise le contournement via la variable de session
-- app.reputation_update = 'true' (posée par les fonctions SECURITY DEFINER
-- de calcul de réputation).
-- ===================================================================

CREATE OR REPLACE FUNCTION public.protect_artisan_readonly_fields()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_is_admin           BOOLEAN;
  v_reputation_update  BOOLEAN;
BEGIN
  -- Contournement pour les fonctions de calcul de réputation
  v_reputation_update := current_setting('app.reputation_update', true) = 'true';

  IF current_role = 'authenticated' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    ) INTO v_is_admin;
  ELSE
    v_is_admin := FALSE;
  END IF;

  IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
    IF current_role <> 'service_role' AND NOT v_is_admin THEN
      RAISE EXCEPTION 'Le champ is_verified est en lecture seule pour les utilisateurs authentifiés. Utilisez le panel admin ou le backend pour valider un artisan.';
    END IF;
  END IF;

  IF NEW.plan IS DISTINCT FROM OLD.plan THEN
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ plan est en lecture seule pour les utilisateurs authentifiés.';
    END IF;
  END IF;

  IF NEW.badge IS DISTINCT FROM OLD.badge THEN
    IF current_role <> 'service_role' AND NOT v_reputation_update THEN
      RAISE EXCEPTION 'Le champ badge est en lecture seule pour les utilisateurs authentifiés.';
    END IF;
  END IF;

  IF NEW.rating_avg IS DISTINCT FROM OLD.rating_avg THEN
    IF current_role <> 'service_role' AND NOT v_reputation_update THEN
      RAISE EXCEPTION 'Le champ rating_avg est calculé automatiquement et ne peut pas être modifié manuellement.';
    END IF;
  END IF;

  IF NEW.jobs_count IS DISTINCT FROM OLD.jobs_count THEN
    IF current_role <> 'service_role' AND NOT v_reputation_update THEN
      RAISE EXCEPTION 'Le champ jobs_count est calculé automatiquement et ne peut pas être modifié manuellement.';
    END IF;
  END IF;

  -- Nouveaux champs réputation (protégés de la même façon)
  IF NEW.reviews_count IS DISTINCT FROM OLD.reviews_count THEN
    IF current_role <> 'service_role' AND NOT v_reputation_update THEN
      RAISE EXCEPTION 'Le champ reviews_count est calculé automatiquement.';
    END IF;
  END IF;

  IF NEW.recommendation_rate IS DISTINCT FROM OLD.recommendation_rate THEN
    IF current_role <> 'service_role' AND NOT v_reputation_update THEN
      RAISE EXCEPTION 'Le champ recommendation_rate est calculé automatiquement.';
    END IF;
  END IF;

  IF NEW.response_time_hours IS DISTINCT FROM OLD.response_time_hours THEN
    IF current_role <> 'service_role' AND NOT v_reputation_update THEN
      RAISE EXCEPTION 'Le champ response_time_hours est calculé automatiquement.';
    END IF;
  END IF;

  IF NEW.completion_rate IS DISTINCT FROM OLD.completion_rate THEN
    IF current_role <> 'service_role' AND NOT v_reputation_update THEN
      RAISE EXCEPTION 'Le champ completion_rate est calculé automatiquement.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_artisan_readonly_fields() FROM PUBLIC;

-- ===================================================================
-- 1. COLONNES RÉPUTATION sur la table artisans
-- ===================================================================

ALTER TABLE public.artisans
  ADD COLUMN IF NOT EXISTS reviews_count       INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS recommendation_rate INTEGER NOT NULL DEFAULT 0 CHECK (recommendation_rate BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS response_time_hours NUMERIC(5,1),
  ADD COLUMN IF NOT EXISTS completion_rate     INTEGER NOT NULL DEFAULT 0 CHECK (completion_rate BETWEEN 0 AND 100);

-- ===================================================================
-- 2. TABLE reviews
-- Avis vérifiés clients → artisans, liés à une réservation terminée.
-- Un seul avis par couple (client, booking).
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.reviews (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id        UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
  client_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  artisan_id        UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  rating            SMALLINT    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title             TEXT,
  body              TEXT,
  would_recommend   BOOLEAN     NOT NULL DEFAULT TRUE,
  status            TEXT        NOT NULL DEFAULT 'pending_publish'
                                CHECK (status IN ('pending_publish','published','rejected','hidden')),
  published_at      TIMESTAMPTZ,
  rejection_reason  TEXT,
  submitted_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_review_per_booking UNIQUE (booking_id, client_id)
);

-- Idempotence : ajouter les colonnes si la table existait sans elles (exécution partielle précédente)
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS status           TEXT        NOT NULL DEFAULT 'pending_publish'
                                            CHECK (status IN ('pending_publish','published','rejected','hidden')),
  ADD COLUMN IF NOT EXISTS published_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS submitted_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at       TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_reviews_artisan_id    ON public.reviews (artisan_id, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_client_id     ON public.reviews (client_id);
CREATE INDEX IF NOT EXISTS idx_reviews_booking_id    ON public.reviews (booking_id);
CREATE INDEX IF NOT EXISTS idx_reviews_status        ON public.reviews (status, published_at DESC);

-- ===================================================================
-- 3. TABLE review_criteria
-- Critères détaillés (qualité, ponctualité, communication, rapport qualité/prix).
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.review_criteria (
  id          UUID     PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id   UUID     NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  criterion   TEXT     NOT NULL CHECK (criterion IN ('quality','punctuality','communication','value')),
  score       SMALLINT NOT NULL CHECK (score BETWEEN 1 AND 5),
  CONSTRAINT uq_review_criterion UNIQUE (review_id, criterion)
);

CREATE INDEX IF NOT EXISTS idx_review_criteria_review_id ON public.review_criteria (review_id);

-- ===================================================================
-- 4. TABLE review_responses
-- Réponse professionnelle de l'artisan à un avis (1 seule).
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.review_responses (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id   UUID        NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE UNIQUE,
  artisan_id  UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  body        TEXT        NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_hidden   BOOLEAN     NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_review_responses_review_id ON public.review_responses (review_id);

-- ===================================================================
-- 5. TABLE review_reports
-- Signalements d'abus sur les avis.
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.review_reports (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id   UUID        NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  reporter_id UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason      TEXT        NOT NULL CHECK (reason IN ('fake','inappropriate','spam','harassment','other')),
  details     TEXT,
  status      TEXT        NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open','investigating','resolved','dismissed')),
  resolved_by UUID        REFERENCES auth.users(id),
  resolved_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_report_per_user UNIQUE (review_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_review_reports_review_id ON public.review_reports (review_id);
CREATE INDEX IF NOT EXISTS idx_review_reports_status    ON public.review_reports (status);

-- ===================================================================
-- 6. TABLE review_moderation_history
-- Historique des actions de modération sur les avis.
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.review_moderation_history (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id     UUID        NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  moderator_id  UUID        NOT NULL REFERENCES auth.users(id),
  action        TEXT        NOT NULL CHECK (action IN ('approved','rejected','hidden','restored')),
  reason        TEXT,
  previous_status TEXT,
  new_status    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_review_moderation_review_id ON public.review_moderation_history (review_id);
CREATE INDEX IF NOT EXISTS idx_review_moderation_created   ON public.review_moderation_history (created_at DESC);

-- ===================================================================
-- 7. TABLE artisan_feedback
-- Feedback privé de l'artisan sur un client (non public, non punitif).
-- Permet d'améliorer le matching qualité futur.
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.artisan_feedback (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id      UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
  artisan_id      UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  client_id       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  communication   SMALLINT    NOT NULL CHECK (communication BETWEEN 1 AND 5),
  punctuality     SMALLINT    NOT NULL CHECK (punctuality BETWEEN 1 AND 5),
  payment_ease    SMALLINT    NOT NULL CHECK (payment_ease BETWEEN 1 AND 5),
  would_work_again BOOLEAN    NOT NULL DEFAULT TRUE,
  private_notes   TEXT,
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_artisan_feedback_booking UNIQUE (booking_id, artisan_id)
);

CREATE INDEX IF NOT EXISTS idx_artisan_feedback_artisan_id ON public.artisan_feedback (artisan_id);
CREATE INDEX IF NOT EXISTS idx_artisan_feedback_client_id  ON public.artisan_feedback (client_id);

-- ===================================================================
-- 8. TABLE after_sales_requests
-- Demandes SAV post-intervention.
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.after_sales_requests (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id      UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE RESTRICT,
  client_id       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  artisan_id      UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  type            TEXT        NOT NULL CHECK (type IN ('defect','incomplete','guarantee','other')),
  description     TEXT        NOT NULL,
  status          TEXT        NOT NULL DEFAULT 'open'
                              CHECK (status IN ('open','acknowledged','in_progress','resolved','closed','disputed')),
  resolution      TEXT,
  media_urls      JSONB       NOT NULL DEFAULT '[]',
  responded_at    TIMESTAMPTZ,
  resolved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_after_sales_client_id  ON public.after_sales_requests (client_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_artisan_id ON public.after_sales_requests (artisan_id);
CREATE INDEX IF NOT EXISTS idx_after_sales_status     ON public.after_sales_requests (status);

-- ===================================================================
-- 9. TRIGGERS updated_at
-- ===================================================================

DROP TRIGGER IF EXISTS trg_reviews_updated_at ON public.reviews;
CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_review_responses_updated_at ON public.review_responses;
CREATE TRIGGER trg_review_responses_updated_at
  BEFORE UPDATE ON public.review_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_after_sales_updated_at ON public.after_sales_requests;
CREATE TRIGGER trg_after_sales_updated_at
  BEFORE UPDATE ON public.after_sales_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 10. FONCTION check_review_eligibility
-- Vérifie qu'un client peut déposer un avis sur une réservation.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.check_review_eligibility(
  p_booking_id UUID,
  p_client_id  UUID
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_exists  BOOLEAN;
BEGIN
  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'booking_not_found');
  END IF;

  IF v_booking.client_id <> p_client_id THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'not_your_booking');
  END IF;

  IF v_booking.status NOT IN ('completed', 'closed') THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'booking_not_completed',
      'current_status', v_booking.status);
  END IF;

  -- Fenêtre 60 jours après la clôture
  IF v_booking.completed_at IS NOT NULL
     AND now() > v_booking.completed_at + INTERVAL '60 days' THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'review_window_expired');
  END IF;

  -- Déjà soumis ?
  SELECT EXISTS (
    SELECT 1 FROM public.reviews
    WHERE booking_id = p_booking_id AND client_id = p_client_id
  ) INTO v_exists;

  IF v_exists THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'review_already_submitted');
  END IF;

  RETURN jsonb_build_object('eligible', true, 'artisan_id', v_booking.artisan_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_review_eligibility(UUID, UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.check_review_eligibility(UUID, UUID) FROM PUBLIC;

-- ===================================================================
-- 11. FONCTION submit_review
-- Crée un avis + critères + notifications. Vérifie l'éligibilité.
-- L'avis est en statut 'pending_publish' — la publication est différée.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.submit_review(
  p_booking_id    UUID,
  p_rating        SMALLINT,
  p_title         TEXT DEFAULT NULL,
  p_body          TEXT DEFAULT NULL,
  p_would_recommend BOOLEAN DEFAULT TRUE,
  p_criteria      JSONB DEFAULT '{}'::JSONB
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_client_id  UUID;
  v_check      JSONB;
  v_artisan_id UUID;
  v_review_id  UUID;
  v_criterion  TEXT;
  v_score      SMALLINT;
BEGIN
  v_client_id := auth.uid();
  IF v_client_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'not_authenticated');
  END IF;

  -- Vérification éligibilité
  v_check := public.check_review_eligibility(p_booking_id, v_client_id);
  IF NOT (v_check->>'eligible')::BOOLEAN THEN
    RETURN jsonb_build_object('success', false, 'reason', v_check->>'reason');
  END IF;

  v_artisan_id := (v_check->>'artisan_id')::UUID;

  -- Validation rating
  IF p_rating NOT BETWEEN 1 AND 5 THEN
    RETURN jsonb_build_object('success', false, 'reason', 'invalid_rating');
  END IF;

  -- Insertion avis
  INSERT INTO public.reviews (
    booking_id, client_id, artisan_id,
    rating, title, body, would_recommend, status
  ) VALUES (
    p_booking_id, v_client_id, v_artisan_id,
    p_rating, p_title, p_body, p_would_recommend, 'pending_publish'
  ) RETURNING id INTO v_review_id;

  -- Insertion critères
  FOR v_criterion IN SELECT jsonb_object_keys(p_criteria) LOOP
    v_score := (p_criteria->>v_criterion)::SMALLINT;
    IF v_score BETWEEN 1 AND 5
       AND v_criterion IN ('quality','punctuality','communication','value') THEN
      INSERT INTO public.review_criteria (review_id, criterion, score)
      VALUES (v_review_id, v_criterion, v_score)
      ON CONFLICT (review_id, criterion) DO UPDATE SET score = EXCLUDED.score;
    END IF;
  END LOOP;

  -- Notification artisan
  DECLARE
    v_artisan_user_id UUID;
  BEGIN
    SELECT a.user_id INTO v_artisan_user_id
    FROM public.artisans a WHERE a.id = v_artisan_id;

    IF v_artisan_user_id IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, type, title, body, data, deep_link)
      VALUES (
        v_artisan_user_id,
        'review_received',
        'Nouvel avis reçu',
        'Un client a laissé un avis sur votre intervention.',
        jsonb_build_object('review_id', v_review_id, 'booking_id', p_booking_id),
        '/artisan/my-reviews'
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN jsonb_build_object('success', true, 'review_id', v_review_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_review(UUID, SMALLINT, TEXT, TEXT, BOOLEAN, JSONB) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_review(UUID, SMALLINT, TEXT, TEXT, BOOLEAN, JSONB) FROM PUBLIC;

-- ===================================================================
-- 12. FONCTION publish_pending_reviews
-- Auto-publication des avis en statut pending_publish après 48h.
-- Appelable par service_role (pg_cron ou Edge Function).
-- ===================================================================

CREATE OR REPLACE FUNCTION public.publish_pending_reviews()
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_count INT;
BEGIN
  UPDATE public.reviews
  SET status = 'published', published_at = now()
  WHERE status = 'pending_publish'
    AND submitted_at < now() - INTERVAL '48 hours';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_pending_reviews() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_pending_reviews() TO service_role;

-- ===================================================================
-- 13. FONCTION submit_artisan_feedback
-- Feedback privé de l'artisan sur un client (jamais publié).
-- ===================================================================

CREATE OR REPLACE FUNCTION public.submit_artisan_feedback(
  p_booking_id      UUID,
  p_communication   SMALLINT,
  p_punctuality     SMALLINT,
  p_payment_ease    SMALLINT,
  p_would_work_again BOOLEAN DEFAULT TRUE,
  p_private_notes   TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_artisan_id UUID;
  v_booking    public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO v_booking FROM public.bookings WHERE id = p_booking_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'booking_not_found');
  END IF;

  SELECT a.id INTO v_artisan_id
  FROM public.artisans a WHERE a.user_id = auth.uid();

  IF v_artisan_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'not_an_artisan');
  END IF;

  IF v_booking.artisan_id <> v_artisan_id THEN
    RETURN jsonb_build_object('success', false, 'reason', 'not_your_booking');
  END IF;

  IF v_booking.status NOT IN ('completed', 'closed') THEN
    RETURN jsonb_build_object('success', false, 'reason', 'booking_not_completed');
  END IF;

  INSERT INTO public.artisan_feedback (
    booking_id, artisan_id, client_id,
    communication, punctuality, payment_ease,
    would_work_again, private_notes
  ) VALUES (
    p_booking_id, v_artisan_id, v_booking.client_id,
    p_communication, p_punctuality, p_payment_ease,
    p_would_work_again, p_private_notes
  )
  ON CONFLICT (booking_id, artisan_id) DO UPDATE SET
    communication    = EXCLUDED.communication,
    punctuality      = EXCLUDED.punctuality,
    payment_ease     = EXCLUDED.payment_ease,
    would_work_again = EXCLUDED.would_work_again,
    private_notes    = EXCLUDED.private_notes,
    submitted_at     = now();

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_artisan_feedback(UUID, SMALLINT, SMALLINT, SMALLINT, BOOLEAN, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.submit_artisan_feedback(UUID, SMALLINT, SMALLINT, SMALLINT, BOOLEAN, TEXT) FROM PUBLIC;

-- ===================================================================
-- 14. FONCTION respond_to_review
-- Réponse professionnelle de l'artisan (1 seule par avis).
-- ===================================================================

CREATE OR REPLACE FUNCTION public.respond_to_review(
  p_review_id UUID,
  p_body      TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_artisan_id UUID;
  v_review     public.reviews%ROWTYPE;
BEGIN
  SELECT * INTO v_review FROM public.reviews WHERE id = p_review_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'review_not_found');
  END IF;

  IF v_review.status <> 'published' THEN
    RETURN jsonb_build_object('success', false, 'reason', 'review_not_published');
  END IF;

  SELECT a.id INTO v_artisan_id
  FROM public.artisans a WHERE a.user_id = auth.uid();

  IF v_artisan_id IS NULL OR v_artisan_id <> v_review.artisan_id THEN
    RETURN jsonb_build_object('success', false, 'reason', 'not_your_review');
  END IF;

  IF p_body IS NULL OR length(trim(p_body)) < 10 THEN
    RETURN jsonb_build_object('success', false, 'reason', 'response_too_short');
  END IF;

  INSERT INTO public.review_responses (review_id, artisan_id, body)
  VALUES (p_review_id, v_artisan_id, trim(p_body))
  ON CONFLICT (review_id) DO UPDATE SET
    body       = EXCLUDED.body,
    updated_at = now();

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.respond_to_review(UUID, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.respond_to_review(UUID, TEXT) FROM PUBLIC;

-- ===================================================================
-- 15. FONCTION report_review
-- Signalement d'abus (1 signalement par utilisateur par avis).
-- ===================================================================

CREATE OR REPLACE FUNCTION public.report_review(
  p_review_id UUID,
  p_reason    TEXT,
  p_details   TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_reporter_id UUID;
  v_review      public.reviews%ROWTYPE;
BEGIN
  v_reporter_id := auth.uid();
  IF v_reporter_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'not_authenticated');
  END IF;

  SELECT * INTO v_review FROM public.reviews WHERE id = p_review_id;
  IF NOT FOUND OR v_review.status <> 'published' THEN
    RETURN jsonb_build_object('success', false, 'reason', 'review_not_found');
  END IF;

  -- Auteur d'un avis ne peut pas se signaler lui-même
  IF v_review.client_id = v_reporter_id THEN
    RETURN jsonb_build_object('success', false, 'reason', 'cannot_report_own_review');
  END IF;

  IF p_reason NOT IN ('fake','inappropriate','spam','harassment','other') THEN
    RETURN jsonb_build_object('success', false, 'reason', 'invalid_reason');
  END IF;

  INSERT INTO public.review_reports (review_id, reporter_id, reason, details)
  VALUES (p_review_id, v_reporter_id, p_reason, p_details)
  ON CONFLICT (review_id, reporter_id) DO UPDATE SET
    reason  = EXCLUDED.reason,
    details = EXCLUDED.details,
    status  = 'open';

  RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.report_review(UUID, TEXT, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.report_review(UUID, TEXT, TEXT) FROM PUBLIC;

-- ===================================================================
-- 16. DÉTECTION D'ABUS — trigger auto-hide en cas de signalements multiples
-- ===================================================================

CREATE OR REPLACE FUNCTION public.auto_hide_reported_review()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
DECLARE
  v_report_count INT;
BEGIN
  SELECT COUNT(*) INTO v_report_count
  FROM public.review_reports
  WHERE review_id = NEW.review_id AND status = 'open';

  -- Auto-masquage après 3 signalements ouverts
  IF v_report_count >= 3 THEN
    UPDATE public.reviews
    SET status = 'hidden'
    WHERE id = NEW.review_id AND status = 'published';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_hide_review ON public.review_reports;
CREATE TRIGGER trg_auto_hide_review
  AFTER INSERT OR UPDATE ON public.review_reports
  FOR EACH ROW EXECUTE FUNCTION public.auto_hide_reported_review();

REVOKE ALL ON FUNCTION public.auto_hide_reported_review() FROM PUBLIC;

-- ===================================================================
-- 17. RLS — reviews
-- ===================================================================

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reviews_select_public"       ON public.reviews;
DROP POLICY IF EXISTS "reviews_insert_authenticated" ON public.reviews;
DROP POLICY IF EXISTS "reviews_update_self"          ON public.reviews;

-- Lecture : avis publiés visibles par tous, tous ses propres avis visibles par le client
CREATE POLICY "reviews_select_public" ON public.reviews
  FOR SELECT USING (
    status = 'published'
    OR client_id = auth.uid()
  );

-- Insertion via RPC uniquement (submit_review est SECURITY DEFINER)
-- Pas de CREATE POLICY FOR INSERT pour les utilisateurs normaux.

-- ===================================================================
-- 18. RLS — review_criteria
-- ===================================================================

ALTER TABLE public.review_criteria ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_criteria_select" ON public.review_criteria;
CREATE POLICY "review_criteria_select" ON public.review_criteria
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.reviews r
      WHERE r.id = review_id
        AND (r.status = 'published' OR r.client_id = auth.uid())
    )
  );

-- ===================================================================
-- 19. RLS — review_responses
-- ===================================================================

ALTER TABLE public.review_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_responses_select" ON public.review_responses;
CREATE POLICY "review_responses_select" ON public.review_responses
  FOR SELECT USING (
    is_hidden = FALSE
    OR EXISTS (
      SELECT 1 FROM public.artisans a
      WHERE a.id = artisan_id AND a.user_id = auth.uid()
    )
  );

-- ===================================================================
-- 20. RLS — review_reports (reporter ou admin)
-- ===================================================================

ALTER TABLE public.review_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_reports_select_own" ON public.review_reports;
CREATE POLICY "review_reports_select_own" ON public.review_reports
  FOR SELECT USING (reporter_id = auth.uid());

-- ===================================================================
-- 21. RLS — review_moderation_history (admin uniquement)
-- ===================================================================

ALTER TABLE public.review_moderation_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "review_mod_history_admin" ON public.review_moderation_history;
CREATE POLICY "review_mod_history_admin" ON public.review_moderation_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

-- ===================================================================
-- 22. RLS — artisan_feedback (artisan auteur uniquement)
-- ===================================================================

ALTER TABLE public.artisan_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "artisan_feedback_select_own" ON public.artisan_feedback;
CREATE POLICY "artisan_feedback_select_own" ON public.artisan_feedback
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.artisans a
      WHERE a.id = artisan_id AND a.user_id = auth.uid()
    )
  );

-- ===================================================================
-- 23. RLS — after_sales_requests
-- ===================================================================

ALTER TABLE public.after_sales_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "after_sales_select_parties" ON public.after_sales_requests;
CREATE POLICY "after_sales_select_parties" ON public.after_sales_requests
  FOR SELECT USING (
    client_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.artisans a
      WHERE a.id = artisan_id AND a.user_id = auth.uid()
    )
  );

-- ===================================================================
-- RÉCAPITULATIF
-- • Patch protect_artisan_readonly_fields (session var app.reputation_update)
-- • Nouvelles colonnes artisans : reviews_count, recommendation_rate,
--   response_time_hours, completion_rate
-- • Tables : reviews, review_criteria, review_responses, review_reports,
--   review_moderation_history, artisan_feedback, after_sales_requests
-- • Fonctions RPC : check_review_eligibility, submit_review,
--   publish_pending_reviews, submit_artisan_feedback,
--   respond_to_review, report_review
-- • Trigger auto-hide après 3 signalements ouverts
-- • RLS PERMISSIVE sur toutes les tables
-- ===================================================================
