-- Migration 014 — Communication : messaging, notifications, push, préférences
-- Mission 009 — Meetisan
-- NE PAS appliquer sur la production sans autorisation explicite.
-- Idempotente : peut être relancée sans erreur (IF NOT EXISTS, DROP IF EXISTS).

-- ===================================================================
-- 0. FONCTION UTILITAIRE set_updated_at() — créée si absente
-- ===================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ===================================================================
-- 1. CONVERSATIONS
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.conversations (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id       UUID        REFERENCES public.bookings(id) ON DELETE SET NULL,
  client_id        UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  artisan_id       UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  last_message_at  TIMESTAMPTZ,
  last_message_preview TEXT,
  unread_count_client  INT  NOT NULL DEFAULT 0 CHECK (unread_count_client >= 0),
  unread_count_artisan INT  NOT NULL DEFAULT 0 CHECK (unread_count_artisan >= 0),
  is_archived_client   BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived_artisan  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_conversation_client_artisan UNIQUE (client_id, artisan_id, booking_id)
);

-- Ajout des colonnes manquantes si la table existait déjà avec un schéma partiel
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS booking_id           UUID        REFERENCES public.bookings(id) ON DELETE SET NULL;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS client_id            UUID        REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS artisan_id           UUID        REFERENCES public.artisans(id) ON DELETE CASCADE;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS last_message_at      TIMESTAMPTZ;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS last_message_preview  TEXT;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS unread_count_client   INT NOT NULL DEFAULT 0;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS unread_count_artisan  INT NOT NULL DEFAULT 0;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS is_archived_client    BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS is_archived_artisan   BOOLEAN NOT NULL DEFAULT FALSE;

-- Contrainte UNIQUE conditionnelle (ignorée si elle existe déjà)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_conversation_client_artisan'
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT uq_conversation_client_artisan UNIQUE (client_id, artisan_id, booking_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_conversations_client  ON public.conversations (client_id,  last_message_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_conversations_artisan ON public.conversations (artisan_id, last_message_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_conversations_booking ON public.conversations (booking_id);

-- ===================================================================
-- 2. MESSAGES
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.messages (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID        NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content         TEXT,
  message_type    TEXT        NOT NULL DEFAULT 'text'
                  CHECK (message_type IN ('text', 'voice', 'image', 'file', 'system')),
  status          TEXT        NOT NULL DEFAULT 'sent'
                  CHECK (status IN ('sent', 'delivered', 'read')),
  is_moderated    BOOLEAN     NOT NULL DEFAULT FALSE,
  moderated_at    TIMESTAMPTZ,
  moderated_by    UUID        REFERENCES auth.users(id),
  reply_to_id     UUID        REFERENCES public.messages(id) ON DELETE SET NULL,
  metadata        JSONB       NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_message_has_content CHECK (
    content IS NOT NULL OR message_type IN ('voice', 'image', 'file')
  )
);

ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS conversation_id UUID        REFERENCES public.conversations(id) ON DELETE CASCADE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS sender_id      UUID        REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS content        TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS message_type   TEXT        NOT NULL DEFAULT 'text';
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS status         TEXT        NOT NULL DEFAULT 'sent';
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS is_moderated   BOOLEAN     NOT NULL DEFAULT FALSE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS moderated_at  TIMESTAMPTZ;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS moderated_by  UUID        REFERENCES auth.users(id);
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS reply_to_id   UUID        REFERENCES public.messages(id) ON DELETE SET NULL;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS metadata      JSONB       NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_sender       ON public.messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_moderated    ON public.messages (is_moderated) WHERE is_moderated = TRUE;

-- ===================================================================
-- 3. PIÈCES JOINTES
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.message_attachments (
  id               UUID     PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id       UUID     NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  storage_bucket   TEXT     NOT NULL CHECK (storage_bucket IN ('meetisan-docs', 'message-media')),
  storage_path     TEXT     NOT NULL,
  file_name        TEXT,
  file_size        INT      CHECK (file_size > 0),
  mime_type        TEXT,
  duration_seconds INT      CHECK (duration_seconds > 0),
  thumbnail_path   TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attachments_message ON public.message_attachments (message_id);

-- ===================================================================
-- 4. NOTIFICATIONS
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.notifications (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type       TEXT        NOT NULL
             CHECK (type IN ('new_message', 'booking_update', 'reminder', 'payment', 'system', 'moderation')),
  title      TEXT        NOT NULL,
  body       TEXT        NOT NULL,
  data       JSONB       NOT NULL DEFAULT '{}',
  is_read    BOOLEAN     NOT NULL DEFAULT FALSE,
  read_at    TIMESTAMPTZ,
  deep_link  TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user   ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications (user_id, is_read) WHERE is_read = FALSE;

-- ===================================================================
-- 5. TOKENS PUSH (Expo)
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.push_tokens (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token      TEXT        NOT NULL UNIQUE,
  platform   TEXT        CHECK (platform IN ('ios', 'android', 'web')),
  is_active  BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.push_tokens ADD COLUMN IF NOT EXISTS user_id    UUID        REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.push_tokens ADD COLUMN IF NOT EXISTS token      TEXT;
ALTER TABLE public.push_tokens ADD COLUMN IF NOT EXISTS platform   TEXT        CHECK (platform IN ('ios', 'android', 'web'));
ALTER TABLE public.push_tokens ADD COLUMN IF NOT EXISTS is_active  BOOLEAN     NOT NULL DEFAULT TRUE;

-- Contrainte UNIQUE sur token (conditionnelle)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'push_tokens_token_key'
  ) THEN
    ALTER TABLE public.push_tokens ADD CONSTRAINT push_tokens_token_key UNIQUE (token);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_push_tokens_user  ON public.push_tokens (user_id) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_push_tokens_token ON public.push_tokens (token);

-- ===================================================================
-- 6. PRÉFÉRENCES DE COMMUNICATION
-- ===================================================================

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  push_enabled         BOOLEAN     NOT NULL DEFAULT TRUE,
  email_enabled        BOOLEAN     NOT NULL DEFAULT FALSE,
  sms_enabled          BOOLEAN     NOT NULL DEFAULT FALSE,
  whatsapp_enabled     BOOLEAN     NOT NULL DEFAULT FALSE,
  booking_updates      BOOLEAN     NOT NULL DEFAULT TRUE,
  new_messages         BOOLEAN     NOT NULL DEFAULT TRUE,
  reminders            BOOLEAN     NOT NULL DEFAULT TRUE,
  marketing            BOOLEAN     NOT NULL DEFAULT FALSE,
  quiet_hours_enabled  BOOLEAN     NOT NULL DEFAULT FALSE,
  quiet_hours_start    TIME        NOT NULL DEFAULT '22:00',
  quiet_hours_end      TIME        NOT NULL DEFAULT '08:00',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS push_enabled         BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS email_enabled        BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS sms_enabled          BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS whatsapp_enabled     BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS booking_updates      BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS new_messages         BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS reminders            BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS marketing            BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS quiet_hours_enabled  BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS quiet_hours_start    TIME    NOT NULL DEFAULT '22:00';
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS quiet_hours_end      TIME    NOT NULL DEFAULT '08:00';

-- ===================================================================
-- 7. TRIGGERS updated_at
-- ===================================================================

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON public.conversations;
CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_messages_updated_at ON public.messages;
CREATE TRIGGER trg_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_push_tokens_updated_at ON public.push_tokens;
CREATE TRIGGER trg_push_tokens_updated_at
  BEFORE UPDATE ON public.push_tokens
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_notification_prefs_updated_at ON public.notification_preferences;
CREATE TRIGGER trg_notification_prefs_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 8. TRIGGER : mise à jour automatique conversation après nouveau message
-- ===================================================================

CREATE OR REPLACE FUNCTION public.update_conversation_on_message()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
DECLARE
  v_conv public.conversations%ROWTYPE;
BEGIN
  SELECT * INTO v_conv FROM public.conversations WHERE id = NEW.conversation_id;

  UPDATE public.conversations SET
    last_message_at      = NEW.created_at,
    last_message_preview = CASE
      WHEN NEW.message_type = 'text'   THEN LEFT(NEW.content, 100)
      WHEN NEW.message_type = 'voice'  THEN '[Message vocal]'
      WHEN NEW.message_type = 'image'  THEN '[Photo]'
      WHEN NEW.message_type = 'file'   THEN '[Fichier]'
      WHEN NEW.message_type = 'system' THEN '[Système]'
      ELSE '[Message]'
    END,
    unread_count_client  = CASE
      WHEN NEW.sender_id = v_conv.client_id THEN v_conv.unread_count_client
      ELSE v_conv.unread_count_client + 1
    END,
    unread_count_artisan = CASE
      WHEN NEW.sender_id != v_conv.client_id THEN v_conv.unread_count_artisan
      ELSE v_conv.unread_count_artisan + 1
    END
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_message_update_conversation ON public.messages;
CREATE TRIGGER trg_message_update_conversation
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.update_conversation_on_message();

-- ===================================================================
-- 9. TRIGGER : créer notification in-app après nouveau message
-- ===================================================================

CREATE OR REPLACE FUNCTION public.notify_on_message()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
DECLARE
  v_conv       public.conversations%ROWTYPE;
  v_recipient  UUID;
BEGIN
  SELECT * INTO v_conv FROM public.conversations WHERE id = NEW.conversation_id;

  IF NEW.sender_id = v_conv.client_id THEN
    SELECT user_id INTO v_recipient FROM public.artisans WHERE id = v_conv.artisan_id;
  ELSE
    v_recipient := v_conv.client_id;
  END IF;

  IF v_recipient IS NULL OR NEW.message_type = 'system' THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.notification_preferences
    WHERE user_id = v_recipient AND new_messages = FALSE
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, data, deep_link)
  VALUES (
    v_recipient,
    'new_message',
    'Nouveau message',
    COALESCE(LEFT(NEW.content, 80), '[Pièce jointe]'),
    jsonb_build_object(
      'conversation_id', NEW.conversation_id,
      'message_id', NEW.id,
      'booking_id', v_conv.booking_id
    ),
    '/messages/' || NEW.conversation_id
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_message_notify ON public.messages;
CREATE TRIGGER trg_message_notify
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_message();

-- ===================================================================
-- 10. TRIGGER : notification booking_update
-- ===================================================================

CREATE OR REPLACE FUNCTION public.notify_on_booking_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
DECLARE
  v_artisan_user_id UUID;
  v_title TEXT;
  v_body  TEXT;
BEGIN
  IF OLD.status = NEW.status THEN RETURN NEW; END IF;

  SELECT a.user_id INTO v_artisan_user_id
  FROM public.artisans a WHERE a.id = NEW.artisan_id;

  v_title := 'Mise à jour de réservation';
  v_body  := 'Statut : ' || NEW.status;

  IF EXISTS (
    SELECT 1 FROM public.notification_preferences
    WHERE user_id = NEW.client_id AND booking_updates = TRUE
  ) OR NOT EXISTS (
    SELECT 1 FROM public.notification_preferences WHERE user_id = NEW.client_id
  ) THEN
    INSERT INTO public.notifications (user_id, type, title, body, data, deep_link)
    VALUES (
      NEW.client_id, 'booking_update', v_title, v_body,
      jsonb_build_object('booking_id', NEW.id, 'old_status', OLD.status, 'new_status', NEW.status),
      '/booking/' || NEW.id
    );
  END IF;

  IF v_artisan_user_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.notification_preferences
      WHERE user_id = v_artisan_user_id AND booking_updates = TRUE
    ) OR NOT EXISTS (
      SELECT 1 FROM public.notification_preferences WHERE user_id = v_artisan_user_id
    )
  ) THEN
    INSERT INTO public.notifications (user_id, type, title, body, data, deep_link)
    VALUES (
      v_artisan_user_id, 'booking_update', v_title, v_body,
      jsonb_build_object('booking_id', NEW.id, 'old_status', OLD.status, 'new_status', NEW.status),
      '/booking/' || NEW.id
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_notify ON public.bookings;
CREATE TRIGGER trg_booking_notify
  AFTER UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_booking_update();

-- ===================================================================
-- 11. RPC : marquer les messages d'une conversation comme lus
-- ===================================================================

CREATE OR REPLACE FUNCTION public.mark_conversation_read(
  p_conversation_id UUID,
  p_role TEXT
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_conv public.conversations%ROWTYPE;
BEGIN
  SELECT * INTO v_conv FROM public.conversations WHERE id = p_conversation_id;
  IF NOT FOUND THEN RETURN; END IF;

  IF p_role = 'client' AND v_conv.client_id != auth.uid() THEN RETURN; END IF;
  IF p_role = 'artisan' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.artisans a
      WHERE a.id = v_conv.artisan_id AND a.user_id = auth.uid()
    ) THEN RETURN; END IF;
  END IF;

  IF p_role = 'client' THEN
    UPDATE public.conversations SET unread_count_client = 0 WHERE id = p_conversation_id;
  ELSE
    UPDATE public.conversations SET unread_count_artisan = 0 WHERE id = p_conversation_id;
  END IF;

  UPDATE public.messages SET status = 'read', updated_at = now()
  WHERE conversation_id = p_conversation_id
    AND sender_id != auth.uid()
    AND status != 'read';
END;
$$;

REVOKE ALL ON FUNCTION public.mark_conversation_read(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(UUID, TEXT) TO authenticated;

-- ===================================================================
-- 12. RLS POLICIES
-- ===================================================================

ALTER TABLE public.conversations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_attachments    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_tokens            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- conversations
DROP POLICY IF EXISTS conv_select ON public.conversations;
CREATE POLICY conv_select ON public.conversations FOR SELECT TO authenticated
  USING (
    client_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.artisans a WHERE a.id = artisan_id AND a.user_id = auth.uid())
  );

DROP POLICY IF EXISTS conv_insert ON public.conversations;
CREATE POLICY conv_insert ON public.conversations FOR INSERT TO authenticated
  WITH CHECK (client_id = auth.uid());

DROP POLICY IF EXISTS conv_update ON public.conversations;
CREATE POLICY conv_update ON public.conversations FOR UPDATE TO authenticated
  USING (
    client_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.artisans a WHERE a.id = artisan_id AND a.user_id = auth.uid())
  );

-- messages
DROP POLICY IF EXISTS msg_select ON public.messages;
CREATE POLICY msg_select ON public.messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND (
          c.client_id = auth.uid()
          OR EXISTS (SELECT 1 FROM public.artisans a WHERE a.id = c.artisan_id AND a.user_id = auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS msg_insert ON public.messages;
CREATE POLICY msg_insert ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND (
          c.client_id = auth.uid()
          OR EXISTS (SELECT 1 FROM public.artisans a WHERE a.id = c.artisan_id AND a.user_id = auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS msg_update_sender ON public.messages;
CREATE POLICY msg_update_sender ON public.messages FOR UPDATE TO authenticated
  USING (sender_id = auth.uid());

-- message_attachments
DROP POLICY IF EXISTS attach_select ON public.message_attachments;
CREATE POLICY attach_select ON public.message_attachments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.messages m
      JOIN public.conversations c ON c.id = m.conversation_id
      WHERE m.id = message_id
        AND (
          c.client_id = auth.uid()
          OR EXISTS (SELECT 1 FROM public.artisans a WHERE a.id = c.artisan_id AND a.user_id = auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS attach_insert ON public.message_attachments;
CREATE POLICY attach_insert ON public.message_attachments FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.messages m WHERE m.id = message_id AND m.sender_id = auth.uid()
    )
  );

-- notifications
DROP POLICY IF EXISTS notif_select ON public.notifications;
CREATE POLICY notif_select ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS notif_update ON public.notifications;
CREATE POLICY notif_update ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- push_tokens
DROP POLICY IF EXISTS tokens_all ON public.push_tokens;
CREATE POLICY tokens_all ON public.push_tokens FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- notification_preferences
DROP POLICY IF EXISTS prefs_all ON public.notification_preferences;
CREATE POLICY prefs_all ON public.notification_preferences FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ===================================================================
-- 13. REVOKE triggers (non appelables directement)
-- ===================================================================

REVOKE ALL ON FUNCTION public.update_conversation_on_message() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_on_message()              FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_on_booking_update()       FROM PUBLIC;
