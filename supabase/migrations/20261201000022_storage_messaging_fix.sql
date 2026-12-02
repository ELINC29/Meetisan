-- Migration 022 — Correctif Storage, intégrité relationnelle et messagerie
-- Mission 015 — MEETISAN
-- NE PAS appliquer sur la production sans autorisation explicite.
-- Idempotente : toutes les clauses utilisent IF NOT EXISTS / DROP IF EXISTS.
--
-- CONTEXTE : Audit distant du 01/12/2026 a révélé :
--   • conversations : table présente sans clés étrangères ni colonnes étendues
--   • messages      : colonne receiver_id présente (dérive de schéma, non utilisée)
--   • message-media : bucket privé sans aucune politique RLS Storage
--   • artisan-avatars : bucket absent du distant
--   • meetisan-docs : 4 politiques owner-only, sans accès agent de certification
--
-- ═══════════════════════════════════════════════════════════════════════════
-- LOT B — INTÉGRITÉ RELATIONNELLE : conversations
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Colonnes manquantes sur conversations

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS last_message_preview TEXT;

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS unread_count_client INT NOT NULL DEFAULT 0
  CONSTRAINT chk_unread_client CHECK (unread_count_client >= 0);

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS unread_count_artisan INT NOT NULL DEFAULT 0
  CONSTRAINT chk_unread_artisan CHECK (unread_count_artisan >= 0);

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS is_archived_client BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS is_archived_artisan BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 2. Clés étrangères sur conversations (sécurisées : ON DELETE selon conservation)

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'conversations_client_id_fkey'
      AND table_name = 'conversations'
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT conversations_client_id_fkey
      FOREIGN KEY (client_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'conversations_artisan_id_fkey'
      AND table_name = 'conversations'
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT conversations_artisan_id_fkey
      FOREIGN KEY (artisan_id) REFERENCES public.artisans(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'conversations_booking_id_fkey'
      AND table_name = 'conversations'
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT conversations_booking_id_fkey
      FOREIGN KEY (booking_id) REFERENCES public.bookings(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 3. Contrainte UNIQUE sur conversations

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_conversation_client_artisan'
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT uq_conversation_client_artisan
      UNIQUE (client_id, artisan_id, booking_id);
  END IF;
END $$;

-- 4. Index sur conversations

CREATE INDEX IF NOT EXISTS idx_conversations_client
  ON public.conversations (client_id, last_message_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_conversations_artisan
  ON public.conversations (artisan_id, last_message_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_conversations_booking
  ON public.conversations (booking_id);

-- 5. Trigger updated_at sur conversations

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON public.conversations;
CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ═══════════════════════════════════════════════════════════════════════════
-- LOT B — INTÉGRITÉ RELATIONNELLE : messages
-- ═══════════════════════════════════════════════════════════════════════════

-- NOTE : La colonne messages.receiver_id est présente sur le distant mais absente
-- des migrations versionnées. Elle est un vestige d'une version antérieure du schéma.
-- Elle n'est PAS utilisée dans le code applicatif. Elle est conservée (ne pas supprimer
-- de données). Le champ sender_id + la jointure sur conversations suffit pour identifier
-- l'expéditeur et le destinataire.

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS message_type TEXT NOT NULL DEFAULT 'text'
  CONSTRAINT chk_msg_type CHECK (message_type IN ('text', 'voice', 'image', 'file', 'system'));

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'sent'
  CONSTRAINT chk_msg_status CHECK (status IN ('sent', 'delivered', 'read'));

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS is_moderated BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS moderated_by UUID REFERENCES auth.users(id);

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS reply_to_id UUID REFERENCES public.messages(id) ON DELETE SET NULL;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}';

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- FK sender_id

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'messages_sender_id_fkey'
      AND table_name = 'messages'
  ) THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT messages_sender_id_fkey
      FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- FK conversation_id

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'messages_conversation_id_fkey'
      AND table_name = 'messages'
  ) THEN
    ALTER TABLE public.messages
      ADD CONSTRAINT messages_conversation_id_fkey
      FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Index messages

CREATE INDEX IF NOT EXISTS idx_messages_conversation
  ON public.messages (conversation_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_messages_sender
  ON public.messages (sender_id);

-- Trigger updated_at messages

DROP TRIGGER IF EXISTS trg_messages_updated_at ON public.messages;
CREATE TRIGGER trg_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ═══════════════════════════════════════════════════════════════════════════
-- LOT B — PROTECTION : empêcher modification des participants
-- ═══════════════════════════════════════════════════════════════════════════

-- Fonction trigger : empêche la modification de client_id et artisan_id
CREATE OR REPLACE FUNCTION public.prevent_conversation_participant_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
BEGIN
  IF NEW.client_id IS DISTINCT FROM OLD.client_id THEN
    RAISE EXCEPTION 'Modification du client interdit après création';
  END IF;
  IF NEW.artisan_id IS DISTINCT FROM OLD.artisan_id THEN
    RAISE EXCEPTION 'Modification de l''artisan interdit après création';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_conversation_no_participant_change ON public.conversations;
CREATE TRIGGER trg_conversation_no_participant_change
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.prevent_conversation_participant_change();

REVOKE ALL ON FUNCTION public.prevent_conversation_participant_change() FROM PUBLIC;

-- Fonction trigger : empêche la modification du sender_id
CREATE OR REPLACE FUNCTION public.prevent_message_sender_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
BEGIN
  IF NEW.sender_id IS DISTINCT FROM OLD.sender_id THEN
    RAISE EXCEPTION 'Modification de l''expéditeur interdit après envoi';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_message_no_sender_change ON public.messages;
CREATE TRIGGER trg_message_no_sender_change
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.prevent_message_sender_change();

REVOKE ALL ON FUNCTION public.prevent_message_sender_change() FROM PUBLIC;

-- ═══════════════════════════════════════════════════════════════════════════
-- LOT C — STORAGE : message-media (bucket privé, chemins : messages/{messageId}/*)
-- ═══════════════════════════════════════════════════════════════════════════

-- Structure des chemins : messages/{messageId}/{timestamp}.{ext}
-- (storage.foldername(name))[1] = 'messages'
-- (storage.foldername(name))[2] = messageId (UUID)

-- SELECT : participant de la conversation contenant ce message
DROP POLICY IF EXISTS "message_media_select_participant" ON storage.objects;
CREATE POLICY "message_media_select_participant" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'message-media'
    AND auth.uid() IS NOT NULL
    AND (
      EXISTS (
        SELECT 1
        FROM public.messages m
        JOIN public.conversations c ON c.id = m.conversation_id
        WHERE m.id = (storage.foldername(name))[2]::uuid
          AND (
            c.client_id = auth.uid()
            OR EXISTS (
              SELECT 1 FROM public.artisans a
              WHERE a.id = c.artisan_id AND a.user_id = auth.uid()
            )
          )
      )
      OR EXISTS (
        SELECT 1 FROM public.admin_roles ar
        WHERE ar.user_id = auth.uid()
          AND ar.is_active = TRUE
          AND ar.role IN ('super_admin', 'admin_ops', 'mod_agent')
      )
    )
  );

-- INSERT : expéditeur authentifié du message (sender_id = auth.uid())
DROP POLICY IF EXISTS "message_media_insert_sender" ON storage.objects;
CREATE POLICY "message_media_insert_sender" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'message-media'
    AND auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = (storage.foldername(name))[2]::uuid
        AND m.sender_id = auth.uid()
    )
  );

-- UPDATE : interdit (les fichiers de messages sont immuables)
DROP POLICY IF EXISTS "message_media_update_deny" ON storage.objects;
-- (pas de CREATE POLICY FOR UPDATE = UPDATE interdit par défaut)

-- DELETE : expéditeur uniquement, ou admin/mod
DROP POLICY IF EXISTS "message_media_delete_sender" ON storage.objects;
CREATE POLICY "message_media_delete_sender" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'message-media'
    AND (
      EXISTS (
        SELECT 1 FROM public.messages m
        WHERE m.id = (storage.foldername(name))[2]::uuid
          AND m.sender_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.admin_roles ar
        WHERE ar.user_id = auth.uid()
          AND ar.is_active = TRUE
          AND ar.role IN ('super_admin', 'admin_ops', 'mod_agent')
      )
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- LOT D — STORAGE : meetisan-docs — ajout accès agent de certification
-- ═══════════════════════════════════════════════════════════════════════════

-- Les 4 politiques existantes (owner) restent intactes.
-- On ajoute uniquement l'accès en lecture pour les agents de certification
-- et les admins, avec URL signées temporaires (3600s) gérées côté code.

DROP POLICY IF EXISTS "meetisan_docs_select_cert_agent" ON storage.objects;
CREATE POLICY "meetisan_docs_select_cert_agent" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'meetisan-docs'
    AND EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid()
        AND ar.is_active = TRUE
        AND ar.role IN ('super_admin', 'admin_ops', 'cert_agent')
    )
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- LOT E — STORAGE : artisan-avatars (bucket PUBLIC — avatars profil)
-- Les politiques sont reprises depuis la migration 001 pour être idempotentes.
-- ═══════════════════════════════════════════════════════════════════════════

-- ⚠️ ACTION MANUELLE REQUISE AVANT application de cette migration :
--    Créer le bucket dans Supabase Dashboard :
--    Name: artisan-avatars | Public: TRUE | File size limit: 5MB | Mime: image/*

DROP POLICY IF EXISTS "artisan_avatars_select_all"   ON storage.objects;
DROP POLICY IF EXISTS "artisan_avatars_insert_owner" ON storage.objects;
DROP POLICY IF EXISTS "artisan_avatars_update_owner" ON storage.objects;
DROP POLICY IF EXISTS "artisan_avatars_delete_owner" ON storage.objects;

-- SELECT : public (bucket public — URL permanentes autorisées via getPublicUrl)
CREATE POLICY "artisan_avatars_select_all" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'artisan-avatars');

-- INSERT : artisan propriétaire (chemin : {userId}/avatar.{ext})
CREATE POLICY "artisan_avatars_insert_owner" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'artisan-avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- UPDATE : artisan propriétaire
CREATE POLICY "artisan_avatars_update_owner" ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'artisan-avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'artisan-avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- DELETE : artisan propriétaire
CREATE POLICY "artisan_avatars_delete_owner" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'artisan-avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- RÉCAPITULATIF DES ACTIONS MANUELLES REQUISES
-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Créer le bucket "artisan-avatars" : Public=TRUE, Limit=5MB, MIME=image/*
-- 2. Vérifier que "meetisan-docs" est bien en mode Private
-- 3. Vérifier que "message-media" est bien en mode Private
-- 4. Appliquer cette migration depuis le Supabase Dashboard SQL Editor
-- ═══════════════════════════════════════════════════════════════════════════
