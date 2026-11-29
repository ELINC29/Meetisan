-- ============================================================
-- MEETISAN — LOT 3 (patch) : Correction ciblée des politiques RLS
-- Mission 003 — Basé sur l'audit réel de la DB (LOT 1)
-- ============================================================
-- ⚠️  NE PAS APPLIQUER EN PRODUCTION SANS AUTORISATION EXPLICITE
-- ⚠️  NE JAMAIS RÉINITIALISER LA BASE — ce script est additif/correctif
--
-- État constaté (audit 29/11/2026) :
--   • 21 politiques existantes créées manuellement via le dashboard
--   • Failles critiques confirmées sur artisans, bookings, messages
--   • 0 politique storage → documents d'identité cross-accessibles
--
-- Ce script :
--   1. Supprime les politiques incorrectes (par leurs noms exacts du dashboard)
--   2. Les remplace par des politiques correctes avec WITH CHECK
--   3. Ajoute les politiques storage manquantes
--   4. Ajoute les contraintes d'intégrité et index manquants
--
-- Politiques conservées (correctes, non touchées) :
--   "Delete artisan", "Lecture categories", "Lecture subcategories",
--   "conversations_select_participants", "conversations_update_participants",
--   "messages_select_participants", "messages_update_receiver_read",
--   "messages_delete_sender", "Own profile",
--   "push_tokens_select_own", "push_tokens_delete_own"
-- ============================================================

BEGIN;

-- ════════════════════════════════════════════════════════════
-- 1. TABLE : artisans
-- ════════════════════════════════════════════════════════════
-- Problèmes corrigés :
--   "Lecture artisans" SELECT true  → expose id_card_url/selfie_url à tout le monde
--   "Insert artisan"   WITH CHECK NULL → n'importe qui peut insérer
--   "Update artisan"   pas de WITH CHECK → is_verified/plan/badge modifiables

DROP POLICY IF EXISTS "Lecture artisans" ON public.artisans;
DROP POLICY IF EXISTS "Insert artisan"   ON public.artisans;
DROP POLICY IF EXISTS "Update artisan"   ON public.artisans;

-- SELECT : artisans vérifiés visibles par tous (profil public)
CREATE POLICY "artisans_select_verified" ON public.artisans
  FOR SELECT
  USING (is_verified = true);

-- SELECT : un artisan peut voir son propre profil même non vérifié
CREATE POLICY "artisans_select_own" ON public.artisans
  FOR SELECT
  USING (user_id = auth.uid());

-- INSERT : un utilisateur ne peut créer que son propre profil artisan
-- (en pratique c'est le trigger handle_new_user qui crée la ligne,
--  mais cette politique empêche les insertions malveillantes depuis le client)
CREATE POLICY "artisans_insert_own" ON public.artisans
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- UPDATE : l'artisan peut modifier ses champs éditables
-- Les champs sensibles sont verrouillés par WITH CHECK via sous-requête
CREATE POLICY "artisans_update_own" ON public.artisans
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()

    -- is_verified : seul le backend/admin peut valider (jamais le client)
    AND is_verified = (
      SELECT a.is_verified FROM public.artisans a WHERE a.id = artisans.id
    )

    -- plan : seul le backend peut changer l'abonnement
    AND plan IS NOT DISTINCT FROM (
      SELECT a.plan FROM public.artisans a WHERE a.id = artisans.id
    )

    -- badge : seul le backend peut attribuer un badge
    AND badge IS NOT DISTINCT FROM (
      SELECT a.badge FROM public.artisans a WHERE a.id = artisans.id
    )

    -- rating_avg : calculé automatiquement par le backend
    AND rating_avg IS NOT DISTINCT FROM (
      SELECT a.rating_avg FROM public.artisans a WHERE a.id = artisans.id
    )

    -- jobs_count : compteur incrémenté par le backend
    AND jobs_count IS NOT DISTINCT FROM (
      SELECT a.jobs_count FROM public.artisans a WHERE a.id = artisans.id
    )

    -- verification_status : seule la transition → 'pending' est autorisée côté client
    -- (soumettre son dossier de vérification depuis not_submitted/none ou rejected)
    -- Les transitions → 'verified' ou → 'rejected' sont réservées au backend
    -- Note : valeur réelle en DB = 'not_submitted' (équivalent sémantique de 'none')
    AND (
      -- Pas de changement → toujours OK
      verification_status IS NOT DISTINCT FROM (
        SELECT a.verification_status FROM public.artisans a WHERE a.id = artisans.id
      )
      OR
      -- Passage à 'pending' depuis 'not_submitted', 'none' ou 'rejected' → autorisé
      (
        verification_status = 'pending'
        AND (
          SELECT a.verification_status FROM public.artisans a WHERE a.id = artisans.id
        ) IN ('not_submitted', 'none', 'rejected')
      )
    )
  );


-- ════════════════════════════════════════════════════════════
-- 2. TABLE : bookings
-- ════════════════════════════════════════════════════════════
-- Problème corrigé :
--   "Own bookings" ALL sans WITH CHECK → client_id forgeable,
--   statut modifiable librement (pending→completed en un seul UPDATE)

DROP POLICY IF EXISTS "Own bookings" ON public.bookings;

-- SELECT : client voit ses propres réservations, artisan voit les siennes
CREATE POLICY "bookings_select_own" ON public.bookings
  FOR SELECT
  USING (
    client_id = auth.uid()
    OR artisan_id IN (
      SELECT id FROM public.artisans WHERE user_id = auth.uid()
    )
  );

-- INSERT : client uniquement
--   • client_id forcé à auth.uid()
--   • statut initial obligatoirement 'pending'
--   • un artisan ne peut pas créer une réservation
CREATE POLICY "bookings_insert_client" ON public.bookings
  FOR INSERT
  WITH CHECK (
    client_id = auth.uid()
    AND status = 'pending'
    AND NOT EXISTS (
      SELECT 1 FROM public.artisans WHERE user_id = auth.uid()
    )
  );

-- UPDATE artisan : peut accepter, refuser, ou clôturer
--   Transitions autorisées : pending→accepted, pending→cancelled, accepted→completed
CREATE POLICY "bookings_update_artisan" ON public.bookings
  FOR UPDATE
  USING (
    artisan_id IN (
      SELECT id FROM public.artisans WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    -- artisan_id et client_id ne peuvent pas changer
    artisan_id = (SELECT b.artisan_id FROM public.bookings b WHERE b.id = bookings.id)
    AND client_id = (SELECT b.client_id FROM public.bookings b WHERE b.id = bookings.id)
    -- Transitions autorisées pour l'artisan
    AND (
      (status = 'accepted'  AND (SELECT b.status FROM public.bookings b WHERE b.id = bookings.id) = 'pending')
      OR (status = 'cancelled' AND (SELECT b.status FROM public.bookings b WHERE b.id = bookings.id) = 'pending')
      OR (status = 'completed' AND (SELECT b.status FROM public.bookings b WHERE b.id = bookings.id) = 'accepted')
    )
  );

-- UPDATE client : peut uniquement annuler (pending→cancelled)
CREATE POLICY "bookings_update_client" ON public.bookings
  FOR UPDATE
  USING (client_id = auth.uid())
  WITH CHECK (
    client_id = auth.uid()
    AND artisan_id = (SELECT b.artisan_id FROM public.bookings b WHERE b.id = bookings.id)
    AND status = 'cancelled'
    AND (SELECT b.status FROM public.bookings b WHERE b.id = bookings.id) = 'pending'
  );


-- ════════════════════════════════════════════════════════════
-- 3. TABLE : conversations
-- ════════════════════════════════════════════════════════════
-- Problèmes corrigés :
--   "conversations_insert_client_or_artisan" WITH CHECK NULL → client_id forgeable
--   "conversations_delete_participants" DELETE → les conversations ne doivent pas
--    être supprimables par les participants

DROP POLICY IF EXISTS "conversations_insert_client_or_artisan" ON public.conversations;
DROP POLICY IF EXISTS "conversations_delete_participants"       ON public.conversations;

-- INSERT : client uniquement, client_id forcé à auth.uid()
-- artisan_id doit pointer vers un vrai artisan (validation par sous-requête)
CREATE POLICY "conversations_insert_client" ON public.conversations
  FOR INSERT
  WITH CHECK (
    client_id = auth.uid()
    -- L'artisan cible doit exister (artisan_id = artisans.user_id dans conversations)
    AND EXISTS (
      SELECT 1 FROM public.artisans WHERE user_id = conversations.artisan_id
    )
    -- Un artisan ne peut pas initier une conversation
    AND NOT EXISTS (
      SELECT 1 FROM public.artisans WHERE user_id = auth.uid()
    )
  );

-- Pas de politique DELETE → les conversations ne sont pas supprimables côté client


-- ════════════════════════════════════════════════════════════
-- 4. TABLE : messages
-- ════════════════════════════════════════════════════════════
-- Problème corrigé :
--   "messages_insert_participants" WITH CHECK NULL → sender_id usurpable

DROP POLICY IF EXISTS "messages_insert_participants" ON public.messages;

-- INSERT : participant uniquement, sender_id forcé à auth.uid()
CREATE POLICY "messages_insert_participants" ON public.messages
  FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND receiver_id <> auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (c.client_id = auth.uid() OR c.artisan_id = auth.uid())
    )
  );


-- ════════════════════════════════════════════════════════════
-- 5. TABLE : push_tokens
-- ════════════════════════════════════════════════════════════
-- Problème corrigé : "push_tokens_insert_own" WITH CHECK NULL

DROP POLICY IF EXISTS "push_tokens_insert_own" ON public.push_tokens;

CREATE POLICY "push_tokens_insert_own" ON public.push_tokens
  FOR INSERT
  WITH CHECK (user_id = auth.uid());


-- ════════════════════════════════════════════════════════════
-- 6. TABLE : favorites
-- ════════════════════════════════════════════════════════════
-- Ajout WITH CHECK sur la politique ALL (manquant sur INSERT)

DROP POLICY IF EXISTS "Own favorites" ON public.favorites;

CREATE POLICY "favorites_own" ON public.favorites
  FOR ALL
  USING  (client_id = auth.uid())
  WITH CHECK (client_id = auth.uid());


-- ════════════════════════════════════════════════════════════
-- 7. TABLE : reviews
-- ════════════════════════════════════════════════════════════
-- Ajout WITH CHECK sur la politique ALL (manquant sur INSERT)

DROP POLICY IF EXISTS "Own reviews" ON public.reviews;

CREATE POLICY "reviews_own" ON public.reviews
  FOR ALL
  USING  (client_id = auth.uid())
  WITH CHECK (client_id = auth.uid());


-- ════════════════════════════════════════════════════════════
-- 8. STORAGE : meetisan-docs (CRITIQUE — 0 politique existante)
-- ════════════════════════════════════════════════════════════
-- Sans ces politiques, tout utilisateur authentifié peut lire
-- les CNI et selfies de n'importe quel artisan.

CREATE POLICY "meetisan_docs_select_owner" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'meetisan-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "meetisan_docs_insert_owner" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'meetisan-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "meetisan_docs_update_owner" ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'meetisan-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'meetisan-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "meetisan_docs_delete_owner" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'meetisan-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );


-- ════════════════════════════════════════════════════════════
-- 9. CONTRAINTES D'INTÉGRITÉ
-- ════════════════════════════════════════════════════════════

-- Unicité artisan par utilisateur (1 profil max)
CREATE UNIQUE INDEX IF NOT EXISTS artisans_user_id_unique
  ON public.artisans (user_id)
  WHERE user_id IS NOT NULL;

-- Unicité conversation par paire (anti race condition TOCTOU)
-- Vérifier d'abord qu'il n'y a pas de doublons :
-- SELECT client_id, artisan_id, COUNT(*) FROM conversations
--   GROUP BY client_id, artisan_id HAVING COUNT(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS conversations_pair_unique
  ON public.conversations (client_id, artisan_id);

-- CHECK statuts bookings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_schema = 'public' AND table_name = 'bookings'
      AND constraint_name = 'bookings_status_check'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_status_check
      CHECK (status IN ('pending', 'accepted', 'cancelled', 'completed'));
  END IF;
END $$;

-- CHECK verification_status artisans
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_schema = 'public' AND table_name = 'artisans'
      AND constraint_name = 'artisans_verification_status_check'
  ) THEN
    ALTER TABLE public.artisans
      ADD CONSTRAINT artisans_verification_status_check
      CHECK (verification_status IN ('not_submitted', 'none', 'pending', 'verified', 'rejected'));
  END IF;
END $$;

-- Index de performance
CREATE INDEX IF NOT EXISTS bookings_client_id_idx   ON public.bookings (client_id);
CREATE INDEX IF NOT EXISTS bookings_artisan_id_idx  ON public.bookings (artisan_id);
CREATE INDEX IF NOT EXISTS messages_conv_id_idx     ON public.messages (conversation_id);
CREATE INDEX IF NOT EXISTS messages_receiver_id_idx ON public.messages (receiver_id);
CREATE INDEX IF NOT EXISTS conversations_artisan_idx ON public.conversations (artisan_id);

COMMIT;

-- ════════════════════════════════════════════════════════════
-- RÉSUMÉ DES CORRECTIONS
-- ════════════════════════════════════════════════════════════
-- artisans   : SELECT restreint aux vérifiés (+ own), INSERT/UPDATE avec WITH CHECK
-- bookings   : ALL → 4 politiques granulaires avec transitions de statut
-- conversations : INSERT avec client_id forcé, DELETE supprimée
-- messages   : INSERT avec sender_id forcé à auth.uid()
-- push_tokens : INSERT avec user_id forcé
-- favorites  : WITH CHECK ajouté
-- reviews    : WITH CHECK ajouté
-- storage    : 4 politiques meetisan-docs (isolement owner par path)
-- indexes    : UNIQUE artisans.user_id, UNIQUE conversations(pair), performances
-- CHECK      : bookings.status, artisans.verification_status
-- ════════════════════════════════════════════════════════════
-- APRÈS APPLICATION : exécuter supabase/tests/lot6_security_tests.sql
-- pour valider que les protections fonctionnent
-- ════════════════════════════════════════════════════════════
