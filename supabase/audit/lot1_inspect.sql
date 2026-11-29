-- ============================================================
-- MEETISAN — LOT 1 : Script d'audit Supabase (lecture seule)
-- Mission 003 — Sécurité Supabase, autorisations, intégrité
-- ============================================================
-- INSTRUCTIONS :
--   1. Ouvrir Supabase Dashboard → SQL Editor
--   2. Coller ce script et l'exécuter section par section
--   3. Copier chaque résultat et le transmettre pour analyse
-- NE MODIFIE RIEN — uniquement des SELECT, aucune écriture
-- ============================================================


-- ════════════════════════════════════════════════════════════
-- SECTION A — INVENTAIRE DES TABLES ET COLONNES
-- ════════════════════════════════════════════════════════════

-- A1. Liste de toutes les tables du schéma public
SELECT
  table_name,
  table_type
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- A2. Colonnes détaillées de chaque table
SELECT
  t.table_name,
  c.column_name,
  c.ordinal_position  AS pos,
  c.data_type,
  c.udt_name,
  c.character_maximum_length AS max_len,
  c.is_nullable,
  c.column_default,
  c.is_identity,
  c.is_generated
FROM information_schema.tables t
JOIN information_schema.columns c
  ON c.table_schema = t.table_schema
 AND c.table_name   = t.table_name
WHERE t.table_schema = 'public'
  AND t.table_type   = 'BASE TABLE'
ORDER BY t.table_name, c.ordinal_position;

-- A3. Comparaison avec le schéma attendu (d'après l'analyse du code source)
-- Résultat attendu (tables) :
--   artisans, bookings, categories, conversations, messages,
--   profiles, subcategories, [push_tokens ?]
-- Tout écart doit être signalé.


-- ════════════════════════════════════════════════════════════
-- SECTION B — CONTRAINTES (PK, FK, UNIQUE, CHECK)
-- ════════════════════════════════════════════════════════════

-- B1. Toutes les contraintes
SELECT
  tc.constraint_type,
  tc.table_name,
  tc.constraint_name,
  kcu.column_name,
  ccu.table_name   AS ref_table,
  ccu.column_name  AS ref_column,
  rc.update_rule,
  rc.delete_rule
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON kcu.constraint_name = tc.constraint_name
 AND kcu.table_schema    = tc.table_schema
LEFT JOIN information_schema.referential_constraints rc
  ON rc.constraint_name = tc.constraint_name
LEFT JOIN information_schema.constraint_column_usage ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.table_schema = 'public'
ORDER BY tc.table_name, tc.constraint_type, tc.constraint_name;

-- B2. Contraintes CHECK uniquement
SELECT
  cc.constraint_name,
  tc.table_name,
  cc.check_clause
FROM information_schema.check_constraints cc
JOIN information_schema.table_constraints tc
  ON tc.constraint_name = cc.constraint_name
 AND tc.table_schema    = 'public'
ORDER BY tc.table_name, cc.constraint_name;

-- ⚑ ATTENDU : CHECK sur bookings.status IN ('pending','accepted','cancelled','completed')
-- ⚑ ATTENDU : CHECK sur artisans.verification_status IN ('none','pending','verified','rejected')
-- Si ces CHECK sont absents, un client peut insérer n'importe quel statut.


-- ════════════════════════════════════════════════════════════
-- SECTION C — INDEX
-- ════════════════════════════════════════════════════════════

SELECT
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- ⚑ ATTENDU (performance & unicité) :
--   UNIQUE INDEX sur artisans(user_id)
--   UNIQUE INDEX sur conversations(client_id, artisan_id)
--   INDEX sur bookings(client_id), bookings(artisan_id)
--   INDEX sur messages(conversation_id)


-- ════════════════════════════════════════════════════════════
-- SECTION D — ROW LEVEL SECURITY (RLS)
-- ════════════════════════════════════════════════════════════

-- D1. Statut RLS par table (activé / forcé ?)
SELECT
  n.nspname          AS schemaname,
  c.relname          AS tablename,
  c.relrowsecurity   AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
ORDER BY c.relname;

-- ⚑ CRITIQUE : toutes les tables métier DOIVENT avoir rls_enabled = true
-- ⚑ CRITIQUE : si rls_enabled = false → n'importe quel utilisateur peut tout lire/écrire

-- D2. Politiques RLS détaillées
SELECT
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual       AS using_expr,
  with_check AS with_check_expr
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- ⚑ ATTENDU (minimum) :
--   artisans : SELECT public (profils vérifiés), UPDATE owner only (sans is_verified/rating_avg)
--   profiles : SELECT/UPDATE owner only
--   bookings : SELECT/INSERT owner (client_id=auth.uid() ou artisan_id), UPDATE artisan only
--   conversations : SELECT/INSERT participants only
--   messages : SELECT/INSERT participants only, sender_id=auth.uid() forcé
--   push_tokens : SELECT/INSERT/DELETE owner only


-- ════════════════════════════════════════════════════════════
-- SECTION E — PERMISSIONS POSTGRESQL
-- ════════════════════════════════════════════════════════════

-- E1. Privilèges accordés par table
SELECT
  grantee,
  table_schema,
  table_name,
  string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privileges
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
GROUP BY grantee, table_schema, table_name
ORDER BY table_name, grantee;

-- ⚑ ATTENDU :
--   anon       → SELECT uniquement sur artisans (profils publics), categories, subcategories
--   authenticated → SELECT/INSERT/UPDATE selon RLS policies
--   service_role  → ALL (admin backend uniquement, jamais exposé côté client)

-- E2. Vérifier que service_role n'est pas accessible via le client
-- (Rappel : la clé service_role ne doit JAMAIS apparaître dans le code mobile)
SELECT
  rolname,
  rolsuper,
  rolcreaterole,
  rolcreatedb,
  rolbypassrls
FROM pg_roles
WHERE rolname IN ('anon', 'authenticated', 'service_role', 'postgres')
ORDER BY rolname;

-- ⚑ CRITIQUE : service_role a rolbypassrls=true → jamais côté client


-- ════════════════════════════════════════════════════════════
-- SECTION F — FONCTIONS ET TRIGGERS
-- ════════════════════════════════════════════════════════════

-- F1. Fonctions du schéma public
SELECT
  routine_name,
  routine_type,
  data_type   AS return_type,
  security_type,
  routine_definition
FROM information_schema.routines
WHERE routine_schema = 'public'
ORDER BY routine_name;

-- F2. Triggers
SELECT
  trigger_name,
  event_object_schema AS schema,
  event_object_table  AS table_name,
  event_manipulation  AS event,
  action_timing,
  action_statement
FROM information_schema.triggers
WHERE event_object_schema IN ('public', 'auth')
ORDER BY event_object_schema, event_object_table, trigger_name;

-- ⚑ ATTENDU : trigger sur auth.users (INSERT) → crée automatiquement une ligne dans
--   artisans (si type=artisan) ou profiles (si type=client)
--   L'appli fait UPDATE sur artisans après signup → le trigger DOIT créer la ligne d'abord
--   Si absent → la race condition avec sleep(1200) est critique (LOT 5)

-- F3. Fonctions de trigger (corps)
SELECT
  p.proname     AS function_name,
  p.prosecdef   AS security_definer,
  pg_get_functiondef(p.oid) AS definition
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname ILIKE '%user%'
   OR p.proname ILIKE '%artisan%'
   OR p.proname ILIKE '%profile%'
   OR p.proname ILIKE '%signup%'
ORDER BY p.proname;


-- ════════════════════════════════════════════════════════════
-- SECTION G — VUES
-- ════════════════════════════════════════════════════════════

SELECT
  table_name  AS view_name,
  view_definition
FROM information_schema.views
WHERE table_schema = 'public'
ORDER BY table_name;


-- ════════════════════════════════════════════════════════════
-- SECTION H — REALTIME (publications)
-- ════════════════════════════════════════════════════════════

-- H1. Publications existantes
SELECT
  pubname,
  puballtables,
  pubinsert,
  pubupdate,
  pubdelete,
  pubtruncate
FROM pg_publication
ORDER BY pubname;

-- H2. Tables publiées
SELECT
  p.pubname,
  pt.schemaname,
  pt.tablename
FROM pg_publication p
JOIN pg_publication_tables pt ON pt.pubname = p.pubname
ORDER BY p.pubname, pt.schemaname, pt.tablename;

-- ⚑ ATTENTION : Realtime bypasse les politiques RLS côté serveur uniquement si
--   la publication inclut la table ET que le filtre est absent (côté client).
--   Code source : messages.tsx abonne sans filtre user (SEC-003).
--   Vérifier que les tables sensibles ne sont pas publiées en broadcast global.


-- ════════════════════════════════════════════════════════════
-- SECTION I — STORAGE
-- ════════════════════════════════════════════════════════════

-- I1. Buckets
SELECT
  id,
  name,
  public          AS is_public,
  file_size_limit,
  allowed_mime_types,
  created_at
FROM storage.buckets
ORDER BY name;

-- ⚑ ATTENDU :
--   meetisan-docs   → public = false  (bucket PRIVÉ — documents d'identité)
--   artisan-avatars → public = true   (bucket public — photos de profil)
-- Si meetisan-docs est encore public → CRITIQUE SEC-002 non corrigé

-- I2. Politiques RLS du storage
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual       AS using_expr,
  with_check AS with_check_expr
FROM pg_policies
WHERE schemaname = 'storage'
ORDER BY tablename, policyname;

-- ⚑ ATTENDU sur storage.objects pour meetisan-docs :
--   SELECT : auth.uid()::text = (storage.foldername(name))[1]  (isolement owner)
--   INSERT : auth.uid()::text = (storage.foldername(name))[1]
--   DELETE : auth.uid()::text = (storage.foldername(name))[1]
-- Si absent → tout utilisateur authentifié peut lire les CNI des autres artisans

-- I3. Vérification des fichiers existants dans meetisan-docs (sans exposer le contenu)
SELECT
  id,
  bucket_id,
  name,
  owner,
  metadata->>'mimetype' AS mimetype,
  metadata->>'size'     AS size_bytes,
  created_at,
  updated_at
FROM storage.objects
WHERE bucket_id = 'meetisan-docs'
ORDER BY created_at DESC
LIMIT 20;

-- ⚑ ATTENDU : path = {user_id}/avatar.jpg | {user_id}/id_card.jpg | {user_id}/selfie.jpg
-- ⚑ VÉRIFIER : mimetype = 'image/jpeg' (pas de PDF, SVG ou fichiers malicieux)
-- ⚑ VÉRIFIER : owner correspond bien au user_id dans le path


-- ════════════════════════════════════════════════════════════
-- SECTION J — MIGRATIONS EXISTANTES
-- ════════════════════════════════════════════════════════════

-- J1. Historique des migrations Supabase
-- Vérifier si la table existe avant de la lire
SELECT EXISTS (
  SELECT 1 FROM information_schema.schemata
  WHERE schema_name = 'supabase_migrations'
) AS cli_migrations_enabled;

-- Si false → schéma créé manuellement via le Dashboard (aucune migration versionnée)
-- Si true → décommenter la requête ci-dessous :
-- SELECT version, name, executed_at
-- FROM supabase_migrations.schema_migrations
-- ORDER BY executed_at;


-- ════════════════════════════════════════════════════════════
-- SECTION K — COLONNES SENSIBLES (SYNTHÈSE DE RISQUE)
-- ════════════════════════════════════════════════════════════

-- Colonnes que le code client modifie et qui nécessitent une RLS stricte
SELECT
  'artisans'          AS table_name,
  'verification_status' AS column_name,
  'CLIENT modifie directement (verify.tsx L139) — RLS CRITIQUE' AS risk
UNION ALL SELECT 'artisans', 'is_verified',
  'Doit être en lecture seule côté client (seul l''admin/backend peut valider)'
UNION ALL SELECT 'artisans', 'plan',
  'Abonnement — ne doit pas être modifiable par l''artisan'
UNION ALL SELECT 'artisans', 'badge',
  'Badge — ne doit pas être modifiable par l''artisan'
UNION ALL SELECT 'artisans', 'rating_avg',
  'Moyenne calculée — ne doit pas être modifiable par l''artisan'
UNION ALL SELECT 'artisans', 'jobs_count',
  'Compteur — ne doit pas être modifiable par l''artisan'
UNION ALL SELECT 'bookings', 'status',
  'CLIENT insert status=pending — mais peut-il UPDATE vers accepted/completed ?'
UNION ALL SELECT 'messages', 'sender_id',
  'Doit être forcé à auth.uid() — ne peut pas être usurpé'
UNION ALL SELECT 'conversations', 'client_id',
  'Doit être forcé à auth.uid() lors INSERT'
ORDER BY table_name, column_name;

-- ════════════════════════════════════════════════════════════
-- FIN DU SCRIPT
-- ════════════════════════════════════════════════════════════
-- Transmettre les résultats pour analyse dans le rapport LOT 1
-- et génération des politiques RLS (LOT 3)
-- ════════════════════════════════════════════════════════════
