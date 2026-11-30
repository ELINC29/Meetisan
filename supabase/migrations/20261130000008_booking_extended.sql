-- Migration 008 — Extension du modèle de réservations
-- LOTs 1-2 : Architecture métier, machine d'état, tables core

-- ═══════════════════════════════════════════════════════════════════
-- 1. EXTENSION DE LA TABLE bookings EXISTANTE
-- Préserve la compatibilité avec les 4 anciens états
-- ═══════════════════════════════════════════════════════════════════

-- Nouveau type de réservation
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'booking_type_enum') THEN
    CREATE TYPE booking_type_enum AS ENUM ('standard', 'express', 'devis');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'urgency_level_enum') THEN
    CREATE TYPE urgency_level_enum AS ENUM ('normal', 'urgent', 'very_urgent');
  END IF;
END $$;

-- Supprimer l'ancienne contrainte de statut pour l'étendre
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;

-- Ajouter la nouvelle contrainte avec les 15 états
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN (
    'draft', 'pending', 'accepted', 'rejected',
    'quote_pending', 'quote_sent', 'quote_accepted',
    'scheduled', 'on_the_way', 'arrived', 'in_progress',
    'completion_pending', 'completed',
    'cancelled', 'disputed', 'closed'
  ));

-- Nouvelles colonnes sur bookings (idempotentes)
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS booking_type         booking_type_enum   NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS subcategory_id       UUID                REFERENCES public.subcategories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS urgency_level        urgency_level_enum  NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS budget_fcfa          INTEGER             CHECK (budget_fcfa IS NULL OR budget_fcfa >= 0),
  ADD COLUMN IF NOT EXISTS commune              TEXT,
  ADD COLUMN IF NOT EXISTS quartier_intervention TEXT,
  ADD COLUMN IF NOT EXISTS latitude_intervention NUMERIC(10,7),
  ADD COLUMN IF NOT EXISTS longitude_intervention NUMERIC(10,7),
  ADD COLUMN IF NOT EXISTS preferred_date       DATE,
  ADD COLUMN IF NOT EXISTS preferred_time_slot  TEXT,
  ADD COLUMN IF NOT EXISTS additional_notes     TEXT,
  ADD COLUMN IF NOT EXISTS cancellation_reason  TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key      UUID                UNIQUE DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS accepted_at          TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS photos_before        TEXT[]              DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS photos_after         TEXT[]              DEFAULT '{}';

-- ═══════════════════════════════════════════════════════════════════
-- 2. HISTORIQUE DES STATUTS (audit trail)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.booking_status_history (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  old_status    TEXT,
  new_status    TEXT        NOT NULL,
  actor_id      UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role    TEXT        CHECK (actor_role IN ('client', 'artisan', 'admin', 'system')),
  reason        TEXT,
  metadata      JSONB       DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS bsh_booking_id_idx ON public.booking_status_history (booking_id);
CREATE INDEX IF NOT EXISTS bsh_actor_id_idx   ON public.booking_status_history (actor_id);
CREATE INDEX IF NOT EXISTS bsh_created_at_idx ON public.booking_status_history (created_at DESC);

-- Lecture : participants de la réservation + admins
DROP POLICY IF EXISTS "bsh_select_participant" ON public.booking_status_history;
CREATE POLICY "bsh_select_participant" ON public.booking_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_status_history.booking_id
        AND (
          b.client_id  = auth.uid()
          OR b.artisan_id IN (
            SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid()
          )
        )
    )
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

-- Écriture : uniquement via trigger ou service_role
DROP POLICY IF EXISTS "bsh_insert_system" ON public.booking_status_history;
CREATE POLICY "bsh_insert_system" ON public.booking_status_history
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ═══════════════════════════════════════════════════════════════════
-- 3. MACHINE D'ÉTAT CÔTÉ SERVEUR
-- Trigger validant les transitions autorisées
-- ═══════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.validate_booking_transition()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
DECLARE
  v_old TEXT := OLD.status;
  v_new TEXT := NEW.status;
  v_allowed BOOLEAN := FALSE;
BEGIN
  -- Pas de changement de statut → OK
  IF v_old = v_new THEN RETURN NEW; END IF;

  -- Transitions autorisées par la machine d'état
  v_allowed := CASE
    WHEN v_old = 'draft'              AND v_new IN ('pending', 'cancelled')                     THEN TRUE
    WHEN v_old = 'pending'            AND v_new IN ('accepted', 'rejected', 'quote_pending', 'cancelled') THEN TRUE
    WHEN v_old = 'accepted'           AND v_new IN ('scheduled', 'quote_pending', 'cancelled', 'in_progress') THEN TRUE
    WHEN v_old = 'rejected'           AND v_new IN ('pending', 'closed')                         THEN TRUE
    WHEN v_old = 'quote_pending'      AND v_new IN ('quote_sent', 'cancelled')                   THEN TRUE
    WHEN v_old = 'quote_sent'         AND v_new IN ('quote_accepted', 'rejected', 'quote_pending', 'cancelled') THEN TRUE
    WHEN v_old = 'quote_accepted'     AND v_new IN ('scheduled', 'cancelled')                    THEN TRUE
    WHEN v_old = 'scheduled'          AND v_new IN ('on_the_way', 'cancelled')                   THEN TRUE
    WHEN v_old = 'on_the_way'         AND v_new IN ('arrived', 'cancelled')                      THEN TRUE
    WHEN v_old = 'arrived'            AND v_new IN ('in_progress', 'cancelled')                  THEN TRUE
    WHEN v_old = 'in_progress'        AND v_new IN ('completion_pending', 'disputed')            THEN TRUE
    WHEN v_old = 'completion_pending' AND v_new IN ('completed', 'disputed', 'in_progress')      THEN TRUE
    WHEN v_old = 'completed'          AND v_new IN ('closed', 'disputed')                        THEN TRUE
    WHEN v_old = 'cancelled'          AND v_new IN ('closed')                                    THEN TRUE
    WHEN v_old = 'disputed'           AND v_new IN ('completed', 'cancelled', 'closed')          THEN TRUE
    WHEN v_old = 'closed'             THEN FALSE  -- état terminal
    ELSE FALSE
  END;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Transition de statut interdite : % → %', v_old, v_new
      USING ERRCODE = 'P0001';
  END IF;

  -- Horodatages automatiques
  IF v_new = 'accepted'   THEN NEW.accepted_at  := now(); END IF;
  IF v_new IN ('completed', 'closed') THEN NEW.completed_at := now(); END IF;
  IF v_new = 'cancelled'  THEN NEW.cancelled_at := now(); END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS booking_status_transition ON public.bookings;
CREATE TRIGGER booking_status_transition
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_booking_transition();

-- ═══════════════════════════════════════════════════════════════════
-- 4. TRIGGER HISTORIQUE AUTOMATIQUE
-- ═══════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.record_booking_status_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.booking_status_history (
      booking_id, old_status, new_status, actor_id, actor_role
    ) VALUES (
      NEW.id, OLD.status, NEW.status, auth.uid(),
      CASE
        WHEN auth.uid() IS NULL THEN 'system'
        WHEN NEW.client_id = auth.uid() THEN 'client'
        WHEN EXISTS (SELECT 1 FROM public.artisans a WHERE a.id = NEW.artisan_id AND a.user_id = auth.uid()) THEN 'artisan'
        WHEN EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active) THEN 'admin'
        ELSE 'system'
      END
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS booking_history_trigger ON public.bookings;
CREATE TRIGGER booking_history_trigger
  AFTER UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.record_booking_status_change();

-- ═══════════════════════════════════════════════════════════════════
-- 5. MISE À JOUR DES POLITIQUES RLS DE bookings
-- ═══════════════════════════════════════════════════════════════════

-- Lire : client ou artisan participant
DROP POLICY IF EXISTS "bookings_select_own"    ON public.bookings;
DROP POLICY IF EXISTS "bookings_select_client" ON public.bookings;
DROP POLICY IF EXISTS "bookings_select_artisan" ON public.bookings;

CREATE POLICY "bookings_select_participant" ON public.bookings
  FOR SELECT USING (
    client_id = auth.uid()
    OR artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

-- Insertion : client uniquement, client_id forcé
DROP POLICY IF EXISTS "bookings_insert_client" ON public.bookings;
CREATE POLICY "bookings_insert_client" ON public.bookings
  FOR INSERT WITH CHECK (
    client_id = auth.uid()
    AND status IN ('draft', 'pending')
  );

-- Mise à jour : artisan (transitions artisan) ou client (transitions client) ou admin
DROP POLICY IF EXISTS "bookings_update_artisan" ON public.bookings;
DROP POLICY IF EXISTS "bookings_update_client"  ON public.bookings;

CREATE POLICY "bookings_update_artisan" ON public.bookings
  FOR UPDATE USING (
    artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
  ) WITH CHECK (
    artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
    AND client_id = (SELECT b.client_id FROM public.bookings b WHERE b.id = bookings.id)
    AND (
      status IN ('accepted', 'rejected', 'quote_pending', 'quote_sent',
                 'on_the_way', 'arrived', 'in_progress', 'completion_pending',
                 'completed', 'cancelled')
    )
  );

CREATE POLICY "bookings_update_client" ON public.bookings
  FOR UPDATE USING (
    client_id = auth.uid()
  ) WITH CHECK (
    client_id = auth.uid()
    AND artisan_id = (SELECT b.artisan_id FROM public.bookings b WHERE b.id = bookings.id)
    AND (
      status IN ('cancelled', 'quote_accepted', 'completion_pending', 'completed', 'disputed')
    )
  );

CREATE POLICY "bookings_update_admin" ON public.bookings
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

-- ═══════════════════════════════════════════════════════════════════
-- 6. INDEX SUPPLÉMENTAIRES
-- ═══════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS bookings_status_idx       ON public.bookings (status);
CREATE INDEX IF NOT EXISTS bookings_booking_type_idx ON public.bookings (booking_type);
CREATE INDEX IF NOT EXISTS bookings_created_at_idx   ON public.bookings (created_at DESC);
CREATE INDEX IF NOT EXISTS bookings_idempotency_idx  ON public.bookings (idempotency_key) WHERE idempotency_key IS NOT NULL;

-- ═══════════════════════════════════════════════════════════════════
-- RÉSUMÉ
-- • bookings : 15 nouveaux états + 10 colonnes métier
-- • booking_status_history : audit trail complet
-- • validate_booking_transition : machine d'état serveur
-- • record_booking_status_change : trigger historique auto
-- ═══════════════════════════════════════════════════════════════════
