-- Migration 013 — Audit granulaire EXECUTE et correctifs sécurité
-- Phase 1 de clôture Mission 008-A
-- NE PAS appliquer sur la production sans autorisation explicite.

-- ===================================================================
-- 1. REVOKE PUBLIC sur les fonctions trigger-only
-- Ces fonctions ne doivent jamais être appelées directement.
-- ===================================================================

-- Utilisée par trigger on auth.users (handle_new_user)
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;

-- Utilisée par trigger on artisans (protect_artisan_readonly_fields)
REVOKE ALL ON FUNCTION public.protect_artisan_readonly_fields() FROM PUBLIC;

-- Utilisée par trigger AFTER UPDATE on bookings
REVOKE ALL ON FUNCTION public.record_booking_status_change() FROM PUBLIC;

-- Utilisée par trigger BEFORE INSERT/UPDATE on interventions
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;

-- Utilisée par trigger BEFORE INSERT/UPDATE on bookings (machine d'état)
REVOKE ALL ON FUNCTION public.validate_booking_transition() FROM PUBLIC;

-- Utilisée par trigger BEFORE INSERT/UPDATE on quotes
REVOKE ALL ON FUNCTION public.set_quote_reference() FROM PUBLIC;

-- Utilisée par trigger AFTER INSERT/UPDATE/DELETE on quote_items
REVOKE ALL ON FUNCTION public.recalculate_quote_totals() FROM PUBLIC;

-- ===================================================================
-- 2. generate_quote_reference : révoquer le GRANT TO authenticated
-- C'est une fonction interne appelée par set_quote_reference (trigger).
-- Elle ne doit pas être appelable directement via PostgREST.
-- La migration 010 avait accordé ce droit par erreur.
-- ===================================================================

REVOKE ALL ON FUNCTION public.generate_quote_reference() FROM authenticated;
REVOKE ALL ON FUNCTION public.generate_quote_reference() FROM PUBLIC;
-- Le trigger set_quote_reference s'exécute en SECURITY INVOKER et appelle
-- generate_quote_reference (SECURITY DEFINER) — cela fonctionne car le trigger
-- est exécuté en contexte de la session authentifiée.
-- Note : si un problème de permission survient en production, accorder uniquement :
-- GRANT EXECUTE ON FUNCTION public.generate_quote_reference() TO authenticated;

-- ===================================================================
-- 3. protect_artisan_readonly_fields : ajouter SET search_path = public
-- Correction du manque de search_path sur cette fonction SECURITY DEFINER.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.protect_artisan_readonly_fields()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_is_admin BOOLEAN;
BEGIN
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
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ badge est en lecture seule pour les utilisateurs authentifiés.';
    END IF;
  END IF;

  IF NEW.rating_avg IS DISTINCT FROM OLD.rating_avg THEN
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ rating_avg est calculé automatiquement et ne peut pas être modifié manuellement.';
    END IF;
  END IF;

  IF NEW.jobs_count IS DISTINCT FROM OLD.jobs_count THEN
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ jobs_count est calculé automatiquement et ne peut pas être modifié manuellement.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ===================================================================
-- 4. CORRECTIF ANTI-AUTO-VALIDATION : verify_intervention_code
-- L'appelant doit correspondre au rôle p_verified_by_role.
-- Empêche l'artisan (qui génère le code) de se faire passer pour le
-- client afin de valider son propre code.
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
  v_caller_role TEXT;
BEGIN
  SELECT * INTO v_intervention FROM public.interventions WHERE id = p_intervention_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'intervention_not_found');
  END IF;

  -- Déterminer le rôle réel de l'appelant
  IF v_intervention.client_id = auth.uid() THEN
    v_caller_role := 'client';
  ELSIF EXISTS (
    SELECT 1 FROM public.artisans a
    WHERE a.id = v_intervention.artisan_id AND a.user_id = auth.uid()
  ) THEN
    v_caller_role := 'artisan';
  ELSE
    RETURN jsonb_build_object('success', false, 'reason', 'access_denied');
  END IF;

  -- Vérifier que le rôle déclaré correspond au rôle réel
  -- Empêche l'auto-validation : l'artisan ne peut pas se déclarer 'client'
  IF v_caller_role != p_verified_by_role THEN
    RETURN jsonb_build_object('success', false, 'reason', 'role_mismatch');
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
  IF p_code_type = 'start' AND v_caller_role = 'client' THEN
    UPDATE public.interventions SET
      start_confirmed_by_client = TRUE,
      start_code = NULL
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'start' AND v_caller_role = 'artisan' THEN
    UPDATE public.interventions SET
      start_confirmed_by_artisan = TRUE,
      start_code = NULL
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'end' AND v_caller_role = 'client' THEN
    UPDATE public.interventions SET
      end_confirmed_by_client = TRUE,
      end_code = NULL,
      client_confirmed_at = now()
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'end' AND v_caller_role = 'artisan' THEN
    UPDATE public.interventions SET
      end_confirmed_by_artisan = TRUE,
      end_code = NULL
    WHERE id = p_intervention_id;
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- Réaccorder le GRANT après CREATE OR REPLACE
GRANT EXECUTE ON FUNCTION public.verify_intervention_code(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- ===================================================================
-- RÉCAPITULATIF DES PERMISSIONS EFFECTIVES (après migrations 010-013)
-- ===================================================================
-- Fonctions appelables via PostgREST par authenticated :
--   • generate_intervention_code(UUID, TEXT) — artisan uniquement (vérifié en interne)
--   • verify_intervention_code(UUID, TEXT, TEXT, TEXT) — participants, anti-auto-validation
--   • search_artisans(...) — authenticated + anon
--   • get_artisans_in_zone(...) — authenticated + anon
--
-- Fonctions trigger uniquement (non appelables directement) :
--   • handle_new_user()
--   • protect_artisan_readonly_fields()
--   • validate_booking_transition()
--   • record_booking_status_change()
--   • set_updated_at()
--   • set_quote_reference()
--   • recalculate_quote_totals()
--   • check_client_pending_limit()
--   • audit_payment_confirmation()
--   • generate_quote_reference() (interne, appelée par set_quote_reference)
-- ===================================================================
