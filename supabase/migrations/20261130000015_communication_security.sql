-- Migration 015 — Sécurité communication (buckets, RLS rappels, nettoyage)
-- Mission 009
-- NE PAS appliquer sur la production sans autorisation explicite.

-- ===================================================================
-- 1. RAPPELS AUTOMATIQUES — trigger pour les interventions planifiées
-- ===================================================================

CREATE OR REPLACE FUNCTION public.create_intervention_reminder()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
DECLARE
  v_artisan_user_id UUID;
  v_scheduled_at TIMESTAMPTZ;
BEGIN
  -- Intervient seulement à la transition vers 'scheduled'
  IF NEW.status != 'scheduled' OR OLD.status = 'scheduled' THEN
    RETURN NEW;
  END IF;

  v_scheduled_at := NEW.scheduled_at;
  IF v_scheduled_at IS NULL THEN RETURN NEW; END IF;

  SELECT a.user_id INTO v_artisan_user_id
  FROM public.artisans a WHERE a.id = NEW.artisan_id;

  -- Rappel client : 24h avant
  IF v_scheduled_at > now() + INTERVAL '24 hours' THEN
    INSERT INTO public.notifications (user_id, type, title, body, data, deep_link)
    VALUES (
      NEW.client_id,
      'reminder',
      'Rappel intervention',
      'Votre intervention est prévue demain.',
      jsonb_build_object('booking_id', NEW.id, 'reminder_type', '24h'),
      '/booking/' || NEW.id
    );
  END IF;

  -- Rappel artisan : 24h avant
  IF v_artisan_user_id IS NOT NULL AND v_scheduled_at > now() + INTERVAL '24 hours' THEN
    INSERT INTO public.notifications (user_id, type, title, body, data, deep_link)
    VALUES (
      v_artisan_user_id,
      'reminder',
      'Rappel mission',
      'Vous avez une mission planifiée demain.',
      jsonb_build_object('booking_id', NEW.id, 'reminder_type', '24h'),
      '/booking/' || NEW.id
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_reminder ON public.bookings;
CREATE TRIGGER trg_booking_reminder
  AFTER UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.create_intervention_reminder();

REVOKE ALL ON FUNCTION public.create_intervention_reminder() FROM PUBLIC;

-- ===================================================================
-- 2. NETTOYAGE NOTIFICATIONS LUES (>90 jours)
-- Peut être appelé par pg_cron ou une Edge Function planifiée.
-- ===================================================================

CREATE OR REPLACE FUNCTION public.cleanup_old_notifications()
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_deleted INT;
BEGIN
  DELETE FROM public.notifications
  WHERE is_read = TRUE
    AND created_at < now() - INTERVAL '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_old_notifications() FROM PUBLIC;
-- Accorder uniquement au service_role (appelé par pg_cron ou Edge Function)
GRANT EXECUTE ON FUNCTION public.cleanup_old_notifications() TO service_role;

-- ===================================================================
-- 3. GRANT REVOKE trigger functions de communication
-- ===================================================================

REVOKE ALL ON FUNCTION public.update_conversation_on_message() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_on_message()              FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_on_booking_update()       FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_intervention_reminder()   FROM PUBLIC;

-- ===================================================================
-- 4. INDEX supplémentaires pour performance
-- ===================================================================

CREATE INDEX IF NOT EXISTS idx_messages_created_at
  ON public.messages (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_created_at
  ON public.notifications (created_at DESC);

-- ===================================================================
-- RÉCAPITULATIF
-- • Trigger rappels automatiques sur bookings (scheduled_at)
-- • Fonction cleanup_old_notifications() — service_role only
-- • REVOKE PUBLIC sur tous les triggers communication
-- • Bucket message-media : à créer manuellement en mode Public (images)
--   supabase storage create message-media --public
-- ===================================================================
