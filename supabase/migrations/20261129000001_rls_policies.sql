-- ============================================================
-- MEETISAN — LOT 3 : Politiques RLS
-- Mission 003 — Sécurité Supabase
-- ============================================================
-- ⚠️  NE PAS APPLIQUER EN PRODUCTION SANS AUTORISATION EXPLICITE
-- Prérequis : exécuter lot1_inspect.sql et valider le schéma réel
-- ============================================================
-- Ce script suppose que les tables suivantes existent avec le
-- schéma inféré depuis l'analyse du code source :
--   public.artisans, public.profiles, public.categories,
--   public.subcategories, public.bookings, public.conversations,
--   public.messages, public.push_tokens (si elle existe)
-- ============================================================

BEGIN;

-- ════════════════════════════════════════════════════════════
-- 0. ACTIVER RLS SUR TOUTES LES TABLES MÉTIER
-- ════════════════════════════════════════════════════════════

ALTER TABLE public.profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artisans       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages       ENABLE ROW LEVEL SECURITY;

-- push_tokens si elle existe
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'push_tokens'
  ) THEN
    EXECUTE 'ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY';
  END IF;
END $$;


-- ════════════════════════════════════════════════════════════
-- 1. TABLE : profiles
-- ════════════════════════════════════════════════════════════

-- Supprimer les politiques existantes pour repartir proprement
DROP POLICY IF EXISTS "profiles_select_own"  ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_own"  ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own"  ON public.profiles;

-- SELECT : chaque client voit uniquement son propre profil
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT
  USING (id = auth.uid());

-- INSERT : uniquement via trigger (sécurité défensive supplémentaire)
-- L'insertion doit correspondre à auth.uid()
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT
  WITH CHECK (id = auth.uid());

-- UPDATE : client peut modifier son profil (champs sûrs seulement)
-- Les champs sensibles (rôle, etc.) ne sont pas dans profiles → pas de restriction
-- supplémentaire nécessaire ici
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Pas de DELETE côté client
-- (Supprimer auth.users via Supabase Auth si nécessaire)


-- ════════════════════════════════════════════════════════════
-- 2. TABLE : artisans
-- ════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "artisans_select_public"       ON public.artisans;
DROP POLICY IF EXISTS "artisans_select_own"          ON public.artisans;
DROP POLICY IF EXISTS "artisans_update_own"          ON public.artisans;

-- SELECT public : tout le monde peut voir les artisans vérifiés
-- (champs publics uniquement — les champs privés id_card_url/selfie_url
--  sont visibles par le propriétaire via la politique artisans_select_own)
CREATE POLICY "artisans_select_public" ON public.artisans
  FOR SELECT
  USING (is_verified = true);

-- SELECT owner : un artisan peut voir son propre profil complet (même non vérifié)
CREATE POLICY "artisans_select_own" ON public.artisans
  FOR SELECT
  USING (user_id = auth.uid());

-- Note : PERMISSIVE policies → les deux SELECT se cumulent
-- (l'artisan non vérifié ne voit que son propre profil via artisans_select_own,
--  les autres artisans/clients ne voient que les profils vérifiés)

-- UPDATE owner : l'artisan peut modifier ses champs éditables
-- Les champs en lecture seule (is_verified, plan, badge, rating_avg, jobs_count)
-- sont protégés par WITH CHECK via sous-requête sur les valeurs courantes.
-- verification_status : seul le passage vers "pending" (depuis none/rejected) est autorisé.
CREATE POLICY "artisans_update_own" ON public.artisans
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    -- is_verified doit rester inchangé (seul service_role peut le modifier)
    AND is_verified = (
      SELECT a.is_verified FROM public.artisans a WHERE a.id = artisans.id
    )
    -- plan doit rester inchangé (seul service_role peut le modifier)
    AND plan IS NOT DISTINCT FROM (
      SELECT a.plan FROM public.artisans a WHERE a.id = artisans.id
    )
    -- badge doit rester inchangé
    AND badge IS NOT DISTINCT FROM (
      SELECT a.badge FROM public.artisans a WHERE a.id = artisans.id
    )
    -- rating_avg doit rester inchangé (calculé par backend)
    AND rating_avg IS NOT DISTINCT FROM (
      SELECT a.rating_avg FROM public.artisans a WHERE a.id = artisans.id
    )
    -- jobs_count doit rester inchangé (calculé par backend)
    AND jobs_count IS NOT DISTINCT FROM (
      SELECT a.jobs_count FROM public.artisans a WHERE a.id = artisans.id
    )
    -- verification_status : uniquement transition vers 'pending' depuis 'none'/'rejected'
    AND (
      -- Pas de changement de verification_status
      verification_status IS NOT DISTINCT FROM (
        SELECT a.verification_status FROM public.artisans a WHERE a.id = artisans.id
      )
      OR
      -- OU passage à 'pending' si état actuel est 'none' ou 'rejected'
      (
        verification_status = 'pending'
        AND (
          SELECT a.verification_status FROM public.artisans a WHERE a.id = artisans.id
        ) IN ('none', 'rejected', NULL)
      )
    )
  );

-- Pas d'INSERT côté client (géré par trigger sur auth.users)
-- Pas de DELETE côté client


-- ════════════════════════════════════════════════════════════
-- 3. TABLE : categories et subcategories
-- ════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "categories_select_all"    ON public.categories;
DROP POLICY IF EXISTS "subcategories_select_all" ON public.subcategories;

-- SELECT : accessible à tous (données de référence publiques)
CREATE POLICY "categories_select_all" ON public.categories
  FOR SELECT
  USING (true);

CREATE POLICY "subcategories_select_all" ON public.subcategories
  FOR SELECT
  USING (true);

-- INSERT/UPDATE/DELETE : réservé au service_role (pas de politique → accès refusé)


-- ════════════════════════════════════════════════════════════
-- 4. TABLE : bookings
-- ════════════════════════════════════════════════════════════
-- Rappel : bookings.artisan_id = artisans.id (PK de la table artisans, PAS user_id)

DROP POLICY IF EXISTS "bookings_select_client"  ON public.bookings;
DROP POLICY IF EXISTS "bookings_select_artisan" ON public.bookings;
DROP POLICY IF EXISTS "bookings_insert_client"  ON public.bookings;
DROP POLICY IF EXISTS "bookings_update_artisan" ON public.bookings;
DROP POLICY IF EXISTS "bookings_update_client"  ON public.bookings;

-- SELECT : le client voit ses propres réservations
CREATE POLICY "bookings_select_client" ON public.bookings
  FOR SELECT
  USING (client_id = auth.uid());

-- SELECT : l'artisan voit les réservations qui lui sont assignées
CREATE POLICY "bookings_select_artisan" ON public.bookings
  FOR SELECT
  USING (
    artisan_id IN (
      SELECT id FROM public.artisans WHERE user_id = auth.uid()
    )
  );

-- INSERT : uniquement le client, avec client_id forcé à auth.uid()
-- et statut initial = 'pending'
CREATE POLICY "bookings_insert_client" ON public.bookings
  FOR INSERT
  WITH CHECK (
    client_id = auth.uid()
    AND status = 'pending'
    AND NOT EXISTS (
      SELECT 1 FROM public.artisans WHERE user_id = auth.uid()
    )
  );

-- UPDATE statut → artisan (accepted, cancelled depuis pending ; completed depuis accepted)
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
    -- Transitions autorisées pour l'artisan :
    -- pending → accepted
    -- pending → cancelled
    -- accepted → completed
    AND (
      (status = 'accepted'  AND (SELECT b.status FROM public.bookings b WHERE b.id = bookings.id) = 'pending')
      OR (status = 'cancelled' AND (SELECT b.status FROM public.bookings b WHERE b.id = bookings.id) = 'pending')
      OR (status = 'completed' AND (SELECT b.status FROM public.bookings b WHERE b.id = bookings.id) = 'accepted')
    )
  );

-- UPDATE statut → client peut annuler une réservation en attente
CREATE POLICY "bookings_update_client" ON public.bookings
  FOR UPDATE
  USING (client_id = auth.uid())
  WITH CHECK (
    -- client_id ne peut pas changer
    client_id = auth.uid()
    AND artisan_id = (SELECT b.artisan_id FROM public.bookings b WHERE b.id = bookings.id)
    -- Client peut uniquement annuler (pending → cancelled)
    AND status = 'cancelled'
    AND (SELECT b.status FROM public.bookings b WHERE b.id = bookings.id) = 'pending'
  );


-- ════════════════════════════════════════════════════════════
-- 5. TABLE : conversations
-- ════════════════════════════════════════════════════════════
-- Rappel : conversations.artisan_id = artisans.user_id = auth.users.id
-- (PAS artisans.id — incohérence de nommage dans le schéma actuel)

DROP POLICY IF EXISTS "conversations_select_participant" ON public.conversations;
DROP POLICY IF EXISTS "conversations_insert_client"      ON public.conversations;

-- SELECT : chaque participant voit ses conversations
CREATE POLICY "conversations_select_participant" ON public.conversations
  FOR SELECT
  USING (
    client_id  = auth.uid()
    OR artisan_id = auth.uid()
  );

-- INSERT : uniquement le client, avec client_id forcé à auth.uid()
-- artisan_id doit pointer vers un vrai artisan (validation via sous-requête)
CREATE POLICY "conversations_insert_client" ON public.conversations
  FOR INSERT
  WITH CHECK (
    client_id = auth.uid()
    -- Vérifier que l'artisan_id est bien le user_id d'un artisan existant
    AND EXISTS (
      SELECT 1 FROM public.artisans
      WHERE user_id = conversations.artisan_id
    )
    -- Un client ne peut pas créer de conversation en tant qu'artisan
    AND NOT EXISTS (
      SELECT 1 FROM public.artisans WHERE user_id = auth.uid()
    )
  );

-- UPDATE/DELETE : refusé côté client


-- ════════════════════════════════════════════════════════════
-- 6. TABLE : messages
-- ════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "messages_select_participant" ON public.messages;
DROP POLICY IF EXISTS "messages_insert_participant" ON public.messages;
DROP POLICY IF EXISTS "messages_update_read_status" ON public.messages;

-- SELECT : uniquement les participants de la conversation
CREATE POLICY "messages_select_participant" ON public.messages
  FOR SELECT
  USING (
    conversation_id IN (
      SELECT id FROM public.conversations
      WHERE client_id  = auth.uid()
         OR artisan_id = auth.uid()
    )
  );

-- INSERT : participant peut envoyer, sender_id forcé à auth.uid()
CREATE POLICY "messages_insert_participant" ON public.messages
  FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND conversation_id IN (
      SELECT id FROM public.conversations
      WHERE client_id  = auth.uid()
         OR artisan_id = auth.uid()
    )
    -- receiver_id doit être l'autre participant (pas soi-même)
    AND receiver_id <> auth.uid()
  );

-- UPDATE : uniquement is_read par le destinataire
CREATE POLICY "messages_update_read_status" ON public.messages
  FOR UPDATE
  USING (receiver_id = auth.uid())
  WITH CHECK (
    -- Seul is_read peut changer
    sender_id       = (SELECT m.sender_id       FROM public.messages m WHERE m.id = messages.id)
    AND receiver_id = (SELECT m.receiver_id     FROM public.messages m WHERE m.id = messages.id)
    AND content     = (SELECT m.content         FROM public.messages m WHERE m.id = messages.id)
    AND conversation_id = (SELECT m.conversation_id FROM public.messages m WHERE m.id = messages.id)
    AND is_read = true
  );


-- ════════════════════════════════════════════════════════════
-- 7. TABLE : push_tokens (si elle existe)
-- ════════════════════════════════════════════════════════════

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'push_tokens'
  ) THEN
    EXECUTE 'DROP POLICY IF EXISTS "push_tokens_owner" ON public.push_tokens';
    EXECUTE $pol$
      CREATE POLICY "push_tokens_owner" ON public.push_tokens
        USING (user_id = auth.uid())
        WITH CHECK (user_id = auth.uid())
    $pol$;
  END IF;
END $$;


-- ════════════════════════════════════════════════════════════
-- 8. STORAGE : meetisan-docs (bucket PRIVÉ)
-- ════════════════════════════════════════════════════════════
-- L'isolement est basé sur le premier répertoire du path : {user_id}/fichier
-- storage.foldername(name) retourne un tableau de composants de chemin

DROP POLICY IF EXISTS "meetisan_docs_select_owner"  ON storage.objects;
DROP POLICY IF EXISTS "meetisan_docs_insert_owner"  ON storage.objects;
DROP POLICY IF EXISTS "meetisan_docs_update_owner"  ON storage.objects;
DROP POLICY IF EXISTS "meetisan_docs_delete_owner"  ON storage.objects;

-- SELECT (via URL signée) : uniquement le propriétaire du dossier
CREATE POLICY "meetisan_docs_select_owner" ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'meetisan-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- INSERT : uniquement le propriétaire, dans son propre répertoire
-- + restriction des types MIME acceptés
CREATE POLICY "meetisan_docs_insert_owner" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'meetisan-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
    -- Uniquement des images
    AND (storage.extension(name) IN ('jpg', 'jpeg', 'png', 'webp'))
  );

-- UPDATE (upsert) : propriétaire uniquement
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

-- DELETE : propriétaire uniquement
CREATE POLICY "meetisan_docs_delete_owner" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'meetisan-docs'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );


-- ════════════════════════════════════════════════════════════
-- 9. STORAGE : artisan-avatars (bucket PUBLIC)
-- ════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "artisan_avatars_select_all"   ON storage.objects;
DROP POLICY IF EXISTS "artisan_avatars_insert_owner" ON storage.objects;
DROP POLICY IF EXISTS "artisan_avatars_update_owner" ON storage.objects;
DROP POLICY IF EXISTS "artisan_avatars_delete_owner" ON storage.objects;

-- SELECT : public (bucket public)
CREATE POLICY "artisan_avatars_select_all" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'artisan-avatars');

-- INSERT/UPDATE/DELETE : propriétaire uniquement
CREATE POLICY "artisan_avatars_insert_owner" ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'artisan-avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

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

CREATE POLICY "artisan_avatars_delete_owner" ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'artisan-avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );


COMMIT;

-- ════════════════════════════════════════════════════════════
-- POST-VÉRIFICATION
-- ════════════════════════════════════════════════════════════
-- Après application, vérifier avec lot1_inspect.sql (sections D et I)
-- que toutes les politiques sont bien en place.
-- Exécuter ensuite lot6_security_tests.sql pour valider.
-- ════════════════════════════════════════════════════════════
