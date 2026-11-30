-- Migration 012 — Correctifs sécurité Mission 008-A
-- Audit D : autorisation des RPC, REVOKE PUBLIC, search_path
-- Audit C : correction contrainte dates intervention (bug colonnes)
-- NE PAS appliquer sur la production sans autorisation explicite.

-- ===================================================================
-- 1. CORRECTION BUG : contrainte dates intervention
-- La migration 011 référençait started_at/ended_at inexistants.
-- Les colonnes réelles sont work_started_at/work_ended_at.
-- ===================================================================

ALTER TABLE interventions
  DROP CONSTRAINT IF EXISTS chk_intervention_dates_order;

ALTER TABLE interventions
  ADD CONSTRAINT chk_intervention_dates_order
  CHECK (
    work_started_at IS NULL OR work_ended_at IS NULL
    OR work_started_at <= work_ended_at
  );

-- ===================================================================
-- 2. REVOKE PUBLIC sur les fonctions SECURITY DEFINER
-- Par défaut, PostgreSQL accorde EXECUTE à PUBLIC sur toutes les
-- nouvelles fonctions. On révoque explicitement puis on accorde
-- uniquement au rôle authenticated.
-- ===================================================================

REVOKE ALL ON FUNCTION public.generate_intervention_code(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verify_intervention_code(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generate_quote_reference() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.recalculate_quote_totals() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.generate_intervention_code(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_intervention_code(UUID, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_quote_reference() TO authenticated;

-- recalculate_quote_totals est appelée par trigger uniquement (pas directement)
-- Elle reste non accessible aux utilisateurs, le trigger s'exécute en contexte SECURITY DEFINER.
-- Note : GRANT TO authenticated pour les deux fonctions RPC exposées via PostgREST.

-- ===================================================================
-- 3. CORRECTION AUTORISATION : generate_intervention_code
-- Vérifie que l'appelant est l'artisan de l'intervention.
-- Seul l'artisan génère le code ; le client le valide.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.generate_intervention_code(
  p_intervention_id UUID,
  p_code_type TEXT  -- 'start' ou 'end'
) RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_code TEXT;
  v_rows INTEGER;
BEGIN
  -- Vérifier que l'appelant est bien l'artisan de cette intervention
  IF NOT EXISTS (
    SELECT 1 FROM public.interventions i
    JOIN public.artisans a ON a.id = i.artisan_id
    WHERE i.id = p_intervention_id
      AND a.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Accès refusé : seul l''artisan peut générer un code de confirmation'
      USING ERRCODE = 'P0001';
  END IF;

  v_code := lpad(floor(random() * 1000000)::TEXT, 6, '0');

  IF p_code_type = 'start' THEN
    UPDATE public.interventions SET
      start_code            = v_code,
      start_code_expires_at = now() + INTERVAL '30 minutes',
      start_code_attempts   = 0
    WHERE id = p_intervention_id AND status IN ('scheduled', 'on_the_way', 'arrived')
    RETURNING 1 INTO v_rows;
  ELSIF p_code_type = 'end' THEN
    UPDATE public.interventions SET
      end_code            = v_code,
      end_code_expires_at = now() + INTERVAL '30 minutes',
      end_code_attempts   = 0
    WHERE id = p_intervention_id AND status = 'in_progress'
    RETURNING 1 INTO v_rows;
  ELSE
    RAISE EXCEPTION 'code_type invalide : %', p_code_type;
  END IF;

  IF v_rows IS NULL THEN
    RAISE EXCEPTION 'Intervention introuvable ou statut incompatible pour ce type de code'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN v_code;
END;
$$;

-- ===================================================================
-- 4. CORRECTION AUTORISATION : verify_intervention_code
-- Vérifie que l'appelant est un participant (artisan ou client).
-- ===================================================================

CREATE OR REPLACE FUNCTION public.verify_intervention_code(
  p_intervention_id UUID,
  p_code_type TEXT,
  p_submitted_code TEXT,
  p_verified_by_role TEXT  -- 'client' ou 'artisan'
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_intervention public.interventions%ROWTYPE;
  v_stored_code TEXT;
  v_expires_at  TIMESTAMPTZ;
  v_attempts    SMALLINT;
  v_is_participant BOOLEAN := FALSE;
BEGIN
  SELECT * INTO v_intervention FROM public.interventions WHERE id = p_intervention_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'intervention_not_found');
  END IF;

  -- Vérifier que l'appelant est un participant à l'intervention
  IF v_intervention.client_id = auth.uid() THEN
    v_is_participant := TRUE;
  ELSIF EXISTS (
    SELECT 1 FROM public.artisans a
    WHERE a.id = v_intervention.artisan_id AND a.user_id = auth.uid()
  ) THEN
    v_is_participant := TRUE;
  END IF;

  IF NOT v_is_participant THEN
    RETURN jsonb_build_object('success', false, 'reason', 'access_denied');
  END IF;

  IF p_code_type = 'start' THEN
    v_stored_code := v_intervention.start_code;
    v_expires_at  := v_intervention.start_code_expires_at;
    v_attempts    := v_intervention.start_code_attempts;
  ELSE
    v_stored_code := v_intervention.end_code;
    v_expires_at  := v_intervention.end_code_expires_at;
    v_attempts    := v_intervention.end_code_attempts;
  END IF;

  IF v_stored_code IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'no_code_generated');
  END IF;

  IF v_attempts >= 3 THEN
    RETURN jsonb_build_object('success', false, 'reason', 'max_attempts_reached');
  END IF;

  IF now() > v_expires_at THEN
    RETURN jsonb_build_object('success', false, 'reason', 'code_expired');
  END IF;

  -- Incrémenter les tentatives AVANT la vérification (protection brute-force)
  IF p_code_type = 'start' THEN
    UPDATE public.interventions SET start_code_attempts = start_code_attempts + 1 WHERE id = p_intervention_id;
  ELSE
    UPDATE public.interventions SET end_code_attempts = end_code_attempts + 1 WHERE id = p_intervention_id;
  END IF;

  IF p_submitted_code != v_stored_code THEN
    RETURN jsonb_build_object('success', false, 'reason', 'wrong_code');
  END IF;

  -- Marquer la confirmation et invalider le code (single-use)
  IF p_code_type = 'start' AND p_verified_by_role = 'client' THEN
    UPDATE public.interventions SET
      start_confirmed_by_client = TRUE,
      start_code = NULL
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'start' AND p_verified_by_role = 'artisan' THEN
    UPDATE public.interventions SET
      start_confirmed_by_artisan = TRUE,
      start_code = NULL
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'end' AND p_verified_by_role = 'client' THEN
    UPDATE public.interventions SET
      end_confirmed_by_client = TRUE,
      end_code = NULL,
      client_confirmed_at = now()
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'end' AND p_verified_by_role = 'artisan' THEN
    UPDATE public.interventions SET
      end_confirmed_by_artisan = TRUE,
      end_code = NULL
    WHERE id = p_intervention_id;
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- ===================================================================
-- 5. SET search_path sur les fonctions SECURITY INVOKER sans it
-- ===================================================================

CREATE OR REPLACE FUNCTION check_client_pending_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_count INT;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM bookings
  WHERE client_id = NEW.client_id
    AND status = 'pending';

  IF v_count >= 10 THEN
    RAISE EXCEPTION 'Limite atteinte : 10 demandes en attente maximum par client';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION audit_payment_confirmation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'confirmed' THEN
    INSERT INTO admin_audit_log(
      admin_id, action, entity_type, entity_id, details
    )
    SELECT
      auth.uid(),
      'payment_confirmed',
      'payment_declaration',
      NEW.id,
      jsonb_build_object(
        'booking_id', NEW.booking_id,
        'amount_fcfa', NEW.amount_fcfa,
        'payment_method', NEW.payment_method,
        'confirmed_at', NOW()
      )
    WHERE auth.uid() IS NOT NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- ===================================================================
-- RÉSUMÉ
-- • Contrainte dates intervention corrigée (work_started_at/work_ended_at)
-- • REVOKE PUBLIC + GRANT authenticated sur toutes les fonctions SECURITY DEFINER
-- • generate_intervention_code : autorisation artisan uniquement
-- • verify_intervention_code : vérification participant (artisan ou client)
-- • check_client_pending_limit + audit_payment_confirmation : SET search_path ajouté
-- ===================================================================
