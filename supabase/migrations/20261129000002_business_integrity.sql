-- ============================================================
-- MEETISAN — LOT 5 : Migrations d'intégrité métier
-- Mission 003 — Sécurité Supabase
-- ============================================================
-- ⚠️  NE PAS APPLIQUER EN PRODUCTION SANS AUTORISATION EXPLICITE
-- ⚠️  NE JAMAIS RÉINITIALISER LA BASE — ces migrations sont additives
-- Prérequis : lot1_inspect.sql exécuté et schéma validé
-- ============================================================

BEGIN;

-- ════════════════════════════════════════════════════════════
-- FIX-01 : UNIQUE INDEX sur artisans(user_id)
-- Un utilisateur auth ne peut avoir qu'un seul profil artisan
-- ════════════════════════════════════════════════════════════

-- Vérifier d'abord qu'il n'y a pas de doublons
-- (Si cette requête retourne des lignes, les nettoyer manuellement avant)
-- SELECT user_id, COUNT(*) FROM artisans GROUP BY user_id HAVING COUNT(*) > 1;

CREATE UNIQUE INDEX IF NOT EXISTS artisans_user_id_unique
  ON public.artisans (user_id)
  WHERE user_id IS NOT NULL;

-- ════════════════════════════════════════════════════════════
-- FIX-02 : UNIQUE INDEX sur conversations(client_id, artisan_id)
-- Empêche les conversations en doublon (race condition TOCTOU dans ensureConversation)
-- ════════════════════════════════════════════════════════════

-- Vérifier d'abord les doublons existants :
-- SELECT client_id, artisan_id, COUNT(*) FROM conversations
--   GROUP BY client_id, artisan_id HAVING COUNT(*) > 1;

CREATE UNIQUE INDEX IF NOT EXISTS conversations_pair_unique
  ON public.conversations (client_id, artisan_id);

-- ════════════════════════════════════════════════════════════
-- FIX-03 : CHECK CONSTRAINT sur bookings.status
-- Valeurs autorisées : pending, accepted, cancelled, completed
-- ════════════════════════════════════════════════════════════

-- Ajouter uniquement si la contrainte n'existe pas déjà
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_schema = 'public'
      AND table_name = 'bookings'
      AND constraint_name = 'bookings_status_check'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_status_check
      CHECK (status IN ('pending', 'accepted', 'cancelled', 'completed'));
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════
-- FIX-04 : CHECK CONSTRAINT sur artisans.verification_status
-- ════════════════════════════════════════════════════════════

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_schema = 'public'
      AND table_name = 'artisans'
      AND constraint_name = 'artisans_verification_status_check'
  ) THEN
    ALTER TABLE public.artisans
      ADD CONSTRAINT artisans_verification_status_check
      CHECK (verification_status IN ('none', 'pending', 'verified', 'rejected'));
  END IF;
END $$;

-- ════════════════════════════════════════════════════════════
-- FIX-05 : TRIGGER — Création automatique du profil à l'inscription
-- Corrige la race condition sleep(1200) dans register.tsx
-- ════════════════════════════════════════════════════════════
-- Ce trigger crée la ligne artisans/profiles immédiatement après
-- la création de l'utilisateur dans auth.users, éliminant le besoin
-- de sleep() côté client.
--
-- Détection du rôle : via raw_user_meta_data->>'type' (défini dans register.tsx)
-- Note de sécurité : user_metadata est contrôlable par l'utilisateur,
-- mais ici le type ne détermine QUE la table où le profil initial est créé,
-- pas les autorisations réelles (celles-ci viennent des tables DB via resolveRole()).

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_type text;
BEGIN
  -- Lire le type depuis les métadonnées du signup
  v_type := NEW.raw_user_meta_data->>'type';

  IF v_type = 'artisan' THEN
    -- Créer une ligne artisan initiale (sera complétée par register.tsx via UPDATE)
    INSERT INTO public.artisans (user_id, verification_status, is_verified)
    VALUES (NEW.id, 'none', false)
    ON CONFLICT (user_id) DO NOTHING;
  ELSE
    -- Par défaut : créer un profil client
    INSERT INTO public.profiles (id)
    VALUES (NEW.id)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- Créer le trigger sur auth.users (s'il n'existe pas déjà)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ════════════════════════════════════════════════════════════
-- FIX-06 : TRIGGER — Protéger les champs en lecture seule sur artisans
-- Couche de sécurité supplémentaire en plus des politiques RLS
-- ════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.protect_artisan_readonly_fields()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- is_verified : seul service_role peut modifier
  IF NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
    -- Autoriser si appelé par service_role (current_role = 'service_role')
    IF current_role <> 'service_role' THEN
      RAISE EXCEPTION 'Le champ is_verified est en lecture seule pour les utilisateurs authentifiés. Utilisez le backend pour valider un artisan.';
    END IF;
  END IF;

  -- plan : seul service_role peut modifier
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

DROP TRIGGER IF EXISTS artisans_readonly_fields ON public.artisans;
CREATE TRIGGER artisans_readonly_fields
  BEFORE UPDATE ON public.artisans
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_artisan_readonly_fields();

-- ════════════════════════════════════════════════════════════
-- FIX-07 : TRIGGER — Valider les transitions de statut bookings
-- ════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.validate_booking_status_transition()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Pas de changement → OK
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  -- service_role peut tout faire
  IF current_role = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- Transitions autorisées :
  IF NOT (
    (OLD.status = 'pending'  AND NEW.status IN ('accepted', 'cancelled'))
    OR (OLD.status = 'accepted' AND NEW.status IN ('completed', 'cancelled'))
  ) THEN
    RAISE EXCEPTION
      'Transition de statut booking invalide : % → %', OLD.status, NEW.status;
  END IF;

  -- client_id et artisan_id ne peuvent pas changer
  IF NEW.client_id IS DISTINCT FROM OLD.client_id THEN
    RAISE EXCEPTION 'client_id est immuable sur une réservation existante.';
  END IF;

  IF NEW.artisan_id IS DISTINCT FROM OLD.artisan_id THEN
    RAISE EXCEPTION 'artisan_id est immuable sur une réservation existante.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_status_transition ON public.bookings;
CREATE TRIGGER bookings_status_transition
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_booking_status_transition();

-- ════════════════════════════════════════════════════════════
-- FIX-08 : TRIGGER — Forcer sender_id dans messages
-- ════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.enforce_message_sender()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Forcer sender_id à auth.uid() (empêche l'usurpation)
  -- service_role est exempt (pour les messages système)
  IF current_role <> 'service_role' THEN
    NEW.sender_id := auth.uid();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS messages_enforce_sender ON public.messages;
CREATE TRIGGER messages_enforce_sender
  BEFORE INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_message_sender();

-- ════════════════════════════════════════════════════════════
-- FIX-09 : TRIGGER — Forcer client_id dans conversations
-- ════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.enforce_conversation_client()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF current_role <> 'service_role' THEN
    NEW.client_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS conversations_enforce_client ON public.conversations;
CREATE TRIGGER conversations_enforce_client
  BEFORE INSERT ON public.conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_conversation_client();

-- ════════════════════════════════════════════════════════════
-- FIX-10 : INDEX de performance manquants
-- ════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS bookings_client_id_idx
  ON public.bookings (client_id);

CREATE INDEX IF NOT EXISTS bookings_artisan_id_idx
  ON public.bookings (artisan_id);

CREATE INDEX IF NOT EXISTS messages_conversation_id_idx
  ON public.messages (conversation_id);

CREATE INDEX IF NOT EXISTS messages_receiver_id_idx
  ON public.messages (receiver_id);

CREATE INDEX IF NOT EXISTS conversations_artisan_id_idx
  ON public.conversations (artisan_id);

COMMIT;

-- ════════════════════════════════════════════════════════════
-- RÉSUMÉ DES CORRECTIONS
-- ════════════════════════════════════════════════════════════
-- FIX-01 : UNIQUE(artisans.user_id) — 1 profil par utilisateur
-- FIX-02 : UNIQUE(conversations.client_id, artisan_id) — anti race condition
-- FIX-03 : CHECK bookings.status — valeurs autorisées uniquement
-- FIX-04 : CHECK artisans.verification_status — valeurs autorisées uniquement
-- FIX-05 : Trigger handle_new_user — corrige sleep(1200) dans register.tsx
-- FIX-06 : Trigger protect_artisan_readonly_fields — défense en profondeur
-- FIX-07 : Trigger validate_booking_status_transition — intégrité des transitions
-- FIX-08 : Trigger enforce_message_sender — anti-usurpation sender_id
-- FIX-09 : Trigger enforce_conversation_client — anti-usurpation client_id
-- FIX-10 : Index de performance sur bookings, messages, conversations
-- ════════════════════════════════════════════════════════════
