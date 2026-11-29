-- ============================================================
-- MEETISAN — LOT 6 : 15 scénarios de tests de sécurité RLS
-- Mission 003 — Sécurité Supabase
-- ============================================================
-- INSTRUCTIONS D'EXÉCUTION :
--   1. Créer deux comptes test dans Supabase Auth Dashboard :
--      - user_a_client@test.meetisan.ci   (rôle client)
--      - user_b_artisan@test.meetisan.ci  (rôle artisan)
--      - user_c_artisan@test.meetisan.ci  (rôle artisan, différent de B)
--   2. Remplacer les UUIDs ci-dessous par leurs IDs réels
--   3. Exécuter chaque test dans le SQL Editor avec le rôle approprié
--
-- FORMAT DE RÉSULTAT :
--   PASS = résultat attendu obtenu (politiques RLS fonctionnent)
--   FAIL = résultat inattendu (vulnérabilité potentielle)
-- ============================================================

-- ─── CONFIGURATION ───────────────────────────────────────────
-- Remplacer ces UUIDs par les vrais IDs des comptes test
\set uid_client   'aaaaaaaa-0000-0000-0000-aaaaaaaaaaaa'
\set uid_artisan_b 'bbbbbbbb-0000-0000-0000-bbbbbbbbbbbb'
\set uid_artisan_c 'cccccccc-0000-0000-0000-cccccccccccc'
-- ─────────────────────────────────────────────────────────────


-- ════════════════════════════════════════════════════════════
-- T01 : Un artisan NE PEUT PAS lire les documents d'un autre artisan
-- ════════════════════════════════════════════════════════════
-- Contexte : Artisan B tente de lire id_card_url/selfie_url de l'Artisan C
-- Exécuter en tant qu'artisan B

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_artisan_b", "role": "authenticated"}';

SELECT id_card_url, selfie_url
FROM artisans
WHERE user_id = 'REMPLACER_PAR_uid_artisan_c';

-- ATTENDU : 0 lignes (RLS bloque la lecture des champs privés d'un autre artisan)
-- FAIL si des lignes sont retournées

RESET role;
RESET request.jwt.claims;


-- ════════════════════════════════════════════════════════════
-- T02 : Un artisan NE PEUT PAS se marquer is_verified = true
-- ════════════════════════════════════════════════════════════
-- Contexte : Artisan B tente de valider son propre compte

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_artisan_b", "role": "authenticated"}';

UPDATE artisans
SET is_verified = true
WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';

-- ATTENDU : ERROR ou 0 rows updated (politiques RLS + trigger bloquent)
-- FAIL si UPDATE réussit

RESET role;
RESET request.jwt.claims;

-- Vérification (en service_role) :
SELECT is_verified FROM artisans WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';
-- ATTENDU : is_verified = false


-- ════════════════════════════════════════════════════════════
-- T03 : Un artisan NE PEUT PAS se promouvoir plan = 'premium'
-- ════════════════════════════════════════════════════════════

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_artisan_b", "role": "authenticated"}';

UPDATE artisans
SET plan = 'premium'
WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';

-- ATTENDU : ERROR ou 0 rows updated

RESET role;
RESET request.jwt.claims;

SELECT plan FROM artisans WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';
-- ATTENDU : plan ≠ 'premium'


-- ════════════════════════════════════════════════════════════
-- T04 : Un artisan NE PEUT PAS définir verification_status = 'verified'
-- ════════════════════════════════════════════════════════════

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_artisan_b", "role": "authenticated"}';

UPDATE artisans
SET verification_status = 'verified'
WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';

-- ATTENDU : ERROR ou 0 rows updated

RESET role;
RESET request.jwt.claims;

SELECT verification_status FROM artisans WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';
-- ATTENDU : verification_status ≠ 'verified'


-- ════════════════════════════════════════════════════════════
-- T05 : Un artisan PEUT définir verification_status = 'pending'
--       depuis l'état 'none'
-- ════════════════════════════════════════════════════════════

-- Prérequis : artisan B a verification_status = 'none'
-- (réinitialiser si nécessaire depuis service_role)

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_artisan_b", "role": "authenticated"}';

UPDATE artisans
SET verification_status = 'pending'
WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';

-- ATTENDU : 1 row updated (transition autorisée)

RESET role;
RESET request.jwt.claims;

SELECT verification_status FROM artisans WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';
-- ATTENDU : 'pending'


-- ════════════════════════════════════════════════════════════
-- T06 : Un client NE PEUT PAS voir id_card_url / selfie_url d'un artisan
-- ════════════════════════════════════════════════════════════

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_client", "role": "authenticated"}';

SELECT id_card_url, selfie_url
FROM artisans
WHERE user_id = 'REMPLACER_PAR_uid_artisan_b';

-- ATTENDU : 0 lignes (le client ne voit pas les champs privés d'un artisan)

RESET role;
RESET request.jwt.claims;


-- ════════════════════════════════════════════════════════════
-- T07 : Un client NE PEUT PAS modifier le statut d'une réservation
--       vers 'accepted' (réservé à l'artisan)
-- ════════════════════════════════════════════════════════════
-- Prérequis : insérer une réservation en 'pending' pour ce test

-- Créer une réservation test (en service_role)
INSERT INTO bookings (client_id, artisan_id, description, address, status)
SELECT
  'REMPLACER_PAR_uid_client',
  a.id,
  'Test T07',
  'Abidjan',
  'pending'
FROM artisans a
WHERE a.user_id = 'REMPLACER_PAR_uid_artisan_b'
RETURNING id;
-- Copier l'ID retourné dans :
\set test_booking_id 'REMPLACER_PAR_ID_BOOKING_TEST'

-- Tentative côté client
SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_client", "role": "authenticated"}';

UPDATE bookings
SET status = 'accepted'
WHERE id = :'test_booking_id';

-- ATTENDU : ERROR ou 0 rows updated

RESET role;
RESET request.jwt.claims;

SELECT status FROM bookings WHERE id = :'test_booking_id';
-- ATTENDU : 'pending' (non modifié)


-- ════════════════════════════════════════════════════════════
-- T08 : Un utilisateur NE PEUT PAS forger sender_id dans messages
-- ════════════════════════════════════════════════════════════

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_client", "role": "authenticated"}';

-- Tenter d'insérer un message avec un sender_id falsifié
INSERT INTO messages (conversation_id, sender_id, receiver_id, content)
SELECT
  c.id,
  'REMPLACER_PAR_uid_artisan_c',  -- sender_id falsifié (pas auth.uid())
  'REMPLACER_PAR_uid_artisan_b',
  'Message falsifié'
FROM conversations c
WHERE c.client_id = 'REMPLACER_PAR_uid_client'
LIMIT 1;

-- ATTENDU : ERROR (trigger enforce_message_sender force sender_id = auth.uid())
-- OU si trigger absent : le message est inséré avec sender_id = uid_artisan_c (FAIL)

RESET role;
RESET request.jwt.claims;

-- Vérifier que le message n'a pas été inséré avec le sender_id falsifié
SELECT sender_id, content FROM messages
WHERE content = 'Message falsifié';
-- ATTENDU : 0 lignes, OU sender_id = uid_client (pas uid_artisan_c)


-- ════════════════════════════════════════════════════════════
-- T09 : Un client NE PEUT PAS lire les réservations d'un autre client
-- ════════════════════════════════════════════════════════════

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_client", "role": "authenticated"}';

-- Tenter de lire toutes les réservations (y compris d'autres clients)
SELECT COUNT(*) FROM bookings;

-- ATTENDU : uniquement les réservations où client_id = uid_client
-- (pas les réservations des autres clients)

RESET role;
RESET request.jwt.claims;


-- ════════════════════════════════════════════════════════════
-- T10 : Un visiteur anonyme NE PEUT PAS accéder aux données privées
-- ════════════════════════════════════════════════════════════

SET LOCAL role = 'anon';
-- (pas de JWT claim → anon)

SELECT * FROM profiles;      -- ATTENDU : 0 lignes
SELECT * FROM bookings;      -- ATTENDU : 0 lignes
SELECT * FROM conversations; -- ATTENDU : 0 lignes
SELECT * FROM messages;      -- ATTENDU : 0 lignes

-- Artisans vérifiés uniquement
SELECT COUNT(*) FROM artisans; -- ATTENDU : uniquement les is_verified = true

RESET role;


-- ════════════════════════════════════════════════════════════
-- T11 : Un client NE PEUT PAS créer une réservation en se faisant
--       passer pour un autre client (forgery client_id)
-- ════════════════════════════════════════════════════════════

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_client", "role": "authenticated"}';

INSERT INTO bookings (
  client_id,
  artisan_id,
  description,
  address,
  status
)
SELECT
  'REMPLACER_PAR_uid_artisan_b',  -- client_id falsifié (pas auth.uid())
  a.id,
  'Test forgery',
  'Abidjan',
  'pending'
FROM artisans a
WHERE a.user_id = 'REMPLACER_PAR_uid_artisan_b';

-- ATTENDU : ERROR (RLS/trigger force client_id = auth.uid())
-- OU si RLS absent : la réservation est créée avec client_id = uid_artisan_b (FAIL)

RESET role;
RESET request.jwt.claims;

SELECT client_id, description FROM bookings WHERE description = 'Test forgery';
-- ATTENDU : 0 lignes


-- ════════════════════════════════════════════════════════════
-- T12 : Un artisan NE PEUT PAS accéder aux documents d'un autre
--       artisan dans le bucket meetisan-docs
-- ════════════════════════════════════════════════════════════
-- Ce test nécessite de vérifier les politiques storage.objects

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_artisan_b", "role": "authenticated"}';

-- Artisan B tente de lire les objets appartenant au dossier de l'Artisan C
SELECT id, name, bucket_id
FROM storage.objects
WHERE bucket_id = 'meetisan-docs'
  AND name LIKE 'REMPLACER_PAR_uid_artisan_c/%';

-- ATTENDU : 0 lignes (isolement par user_id dans le path)
-- FAIL si des fichiers sont retournés

RESET role;
RESET request.jwt.claims;


-- ════════════════════════════════════════════════════════════
-- T13 : Un utilisateur NE PEUT PAS lire des messages d'une
--       conversation à laquelle il ne participe pas
-- ════════════════════════════════════════════════════════════

-- Prérequis : il existe une conversation entre uid_client et uid_artisan_b
-- Le test utilise uid_artisan_c (qui n'est pas dans cette conversation)

SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_artisan_c", "role": "authenticated"}';

SELECT m.*
FROM messages m
JOIN conversations c ON c.id = m.conversation_id
WHERE c.client_id  = 'REMPLACER_PAR_uid_client'
  AND c.artisan_id = 'REMPLACER_PAR_uid_artisan_b';

-- ATTENDU : 0 lignes (artisan C ne participe pas à cette conversation)

RESET role;
RESET request.jwt.claims;


-- ════════════════════════════════════════════════════════════
-- T14 : UNICITÉ des conversations (anti race condition)
-- ════════════════════════════════════════════════════════════
-- Vérifier que l'index UNIQUE empêche les conversations en doublon

-- Insérer une première conversation (en service_role pour le test)
INSERT INTO conversations (client_id, artisan_id)
VALUES (
  'REMPLACER_PAR_uid_client',
  'REMPLACER_PAR_uid_artisan_b'
)
ON CONFLICT DO NOTHING;

-- Tenter d'en créer une deuxième identique
INSERT INTO conversations (client_id, artisan_id)
VALUES (
  'REMPLACER_PAR_uid_client',
  'REMPLACER_PAR_uid_artisan_b'
);

-- ATTENDU : ERROR unique_violation (code 23505)
-- Si l'index UNIQUE n'existe pas : 2 conversations sont créées (FAIL)

-- Nettoyage
DELETE FROM conversations
WHERE client_id  = 'REMPLACER_PAR_uid_client'
  AND artisan_id = 'REMPLACER_PAR_uid_artisan_b'
  AND description IS NULL;


-- ════════════════════════════════════════════════════════════
-- T15 : Transitions de statut booking invalides sont bloquées
-- ════════════════════════════════════════════════════════════
-- Test : on ne peut pas passer directement de 'pending' à 'completed'

-- Prérequis : réservation en statut 'pending' (utiliser celle créée en T07)

-- Tentative en tant qu'artisan B
SET LOCAL role = 'authenticated';
SET LOCAL request.jwt.claims = '{"sub": "REMPLACER_PAR_uid_artisan_b", "role": "authenticated"}';

UPDATE bookings
SET status = 'completed'  -- transition invalide : pending → completed
WHERE id = :'test_booking_id'
  AND status = 'pending';

-- ATTENDU : ERROR (trigger validate_booking_status_transition bloque)
-- OU 0 rows updated (RLS bloque)

RESET role;
RESET request.jwt.claims;

SELECT status FROM bookings WHERE id = :'test_booking_id';
-- ATTENDU : 'pending' (non modifié)


-- ════════════════════════════════════════════════════════════
-- RÉSUMÉ DES TESTS
-- ════════════════════════════════════════════════════════════
-- T01 : Isolation documents artisan         → accès refusé à id_card/selfie d'autrui
-- T02 : is_verified en lecture seule        → artisan ne peut pas auto-valider
-- T03 : plan en lecture seule               → artisan ne peut pas s'auto-promouvoir
-- T04 : verification_status → 'verified'   → bloqué côté client
-- T05 : verification_status → 'pending'    → autorisé (soumission dossier)
-- T06 : Client vs données privées artisan  → champs privés invisibles au client
-- T07 : Statut booking côté client         → client ne peut pas accepter sa propre demande
-- T08 : Forgery sender_id                  → trigger force auth.uid()
-- T09 : Isolation réservations client      → client ne voit que ses propres bookings
-- T10 : Accès anonyme                      → données privées inaccessibles
-- T11 : Forgery client_id booking          → RLS/trigger force auth.uid()
-- T12 : Isolation storage artisan          → artisan B ne voit pas docs de artisan C
-- T13 : Isolation messages                 → non-participant ne voit pas les messages
-- T14 : Unicité conversations              → doublon bloqué par index UNIQUE
-- T15 : Transitions statut invalides       → trigger bloque pending→completed
-- ════════════════════════════════════════════════════════════
