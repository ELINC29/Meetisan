-- Migration 004 — Correctifs RLS du panel admin
-- Mission 006 — Clôture et audit de sécurité
-- IMPORTANT : Ne jamais appliquer sans autorisation explicite sur la production.
--
-- Corrections apportées :
--  FIX-A : Politiques RLS manquantes pour les admins sur artisans + profiles
--  FIX-B : Trigger protect_artisan_readonly_fields étendu aux admins actifs
--  FIX-C : Contrainte CHECK verification_status étendue aux nouveaux statuts
--  FIX-D : ticket_messages — is_internal bloqué à FALSE pour les utilisateurs ordinaires

-- ============================================================
-- FIX-A : Politiques RLS admin sur artisans et profiles
-- ============================================================

-- Sans ces politiques, les admins (clé anon) ne peuvent pas lire tous les artisans
-- ni mettre à jour verification_status / is_verified / is_suspended.

DROP POLICY IF EXISTS "artisans_select_by_admins" ON public.artisans;
CREATE POLICY "artisans_select_by_admins"
  ON public.artisans FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "artisans_update_by_admins" ON public.artisans;
CREATE POLICY "artisans_update_by_admins"
  ON public.artisans FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "profiles_select_by_admins" ON public.profiles;
CREATE POLICY "profiles_select_by_admins"
  ON public.profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "profiles_update_by_admins" ON public.profiles;
CREATE POLICY "profiles_update_by_admins"
  ON public.profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

-- ============================================================
-- FIX-B : Trigger protect_artisan_readonly_fields étendu aux admins
-- ============================================================
-- Le trigger précédent n'autorisait que service_role à changer is_verified.
-- Le panel admin utilise la clé anon (rôle authenticated), pas service_role.
-- On étend la vérification pour autoriser les admins actifs.

CREATE OR REPLACE FUNCTION public.protect_artisan_readonly_fields()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_is_admin BOOLEAN;
BEGIN
  -- Vérifier si l'utilisateur courant est un admin actif
  IF current_role = 'authenticated' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    ) INTO v_is_admin;
  ELSE
    v_is_admin := FALSE;
  END IF;

  -- is_verified : seul service_role ou un admin actif peut modifier
  IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
    IF current_role <> 'service_role' AND NOT v_is_admin THEN
      RAISE EXCEPTION 'Le champ is_verified est en lecture seule pour les utilisateurs authentifiés. Utilisez le panel admin ou le backend pour valider un artisan.';
    END IF;
  END IF;

  -- plan : seul service_role peut modifier (jamais le panel admin)
  IF NEW.plan IS DISTINCT FROM OLD.plan THEN
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ plan est en lecture seule pour les utilisateurs authentifiés.';
    END IF;
  END IF;

  -- badge : seul service_role peut modifier
  IF NEW.badge IS DISTINCT FROM OLD.badge THEN
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ badge est en lecture seule pour les utilisateurs authentifiés.';
    END IF;
  END IF;

  -- rating_avg : calculé par le backend uniquement
  IF NEW.rating_avg IS DISTINCT FROM OLD.rating_avg THEN
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ rating_avg est calculé automatiquement et ne peut pas être modifié manuellement.';
    END IF;
  END IF;

  -- jobs_count : calculé par le backend uniquement
  IF NEW.jobs_count IS DISTINCT FROM OLD.jobs_count THEN
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ jobs_count est calculé automatiquement et ne peut pas être modifié manuellement.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Le trigger existe déjà — CREATE OR REPLACE de la fonction suffit.

-- ============================================================
-- FIX-C : Contrainte CHECK verification_status étendue
-- ============================================================
-- La contrainte existante couvre : 'not_submitted', 'none', 'pending', 'verified', 'rejected'
-- Le panel admin introduit : 'under_review', 'correction_required', 'approved', 'revoked'

ALTER TABLE public.artisans
  DROP CONSTRAINT IF EXISTS artisans_verification_status_check;

ALTER TABLE public.artisans
  ADD CONSTRAINT artisans_verification_status_check
  CHECK (verification_status IN (
    'not_submitted', 'none', 'pending',
    'under_review', 'correction_required',
    'verified', 'approved',
    'rejected', 'revoked'
  ));

-- ============================================================
-- FIX-D : ticket_messages — bloquer is_internal = TRUE pour utilisateurs
-- ============================================================
-- La politique précédente permettait à un utilisateur d'insérer
-- is_internal = TRUE, ce qui aurait caché son message à lui-même
-- mais l'aurait rendu visible aux admins comme note interne.

DROP POLICY IF EXISTS "ticket_messages_insert_own" ON public.ticket_messages;
CREATE POLICY "ticket_messages_insert_own"
  ON public.ticket_messages FOR INSERT
  WITH CHECK (auth.uid() = sender_id AND is_internal = FALSE);
