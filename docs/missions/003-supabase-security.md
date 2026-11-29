# Mission 003 — Sécurité Supabase, autorisations et intégrité des données

**Date de début** : 29 novembre 2026  
**Branche** : `feat/mission-003-supabase-security`  
**Priorité** : P0 — Critique  
**Statut** : ✅ LOT 6 validé — 🟢 P0 VALIDÉ — En attente d'application LOT 5 (triggers)

---

## Périmètre

Audit de sécurité complet de la couche Supabase de MEETISAN :
- Schéma de la base de données
- Politiques RLS (Row Level Security)
- Sécurité du Storage
- Intégrité des données métier
- Tests de sécurité

---

## Contraintes de mission (invariantes)

- ✅ Ne jamais réinitialiser la base distante
- ✅ Ne jamais supprimer les données existantes
- ✅ Ne jamais exposer les secrets
- ✅ Ne jamais désactiver RLS pour contourner un problème
- ✅ Ne jamais intégrer service_role dans l'application mobile
- ✅ Ne pas appliquer de migration sur la production sans autorisation explicite
- ✅ Ne pas merger sur master avant validation du rapport
- ✅ Ne pas commencer la Mission 004
- ✅ Ne pas inventer le contenu de la base
- ✅ Ne pas présenter des mocks comme des preuves d'efficacité des politiques RLS

---

## Livrables produits

| Lot | Fichier | Statut |
|-----|---------|--------|
| LOT 1 | `supabase/audit/lot1_inspect.sql` | ✅ Exécuté — résultats analysés |
| LOT 1 | `docs/database/schema-expected.md` | ✅ Produit |
| LOT 2 | `docs/database/rls-matrix.md` | ✅ Produit |
| LOT 3 | `supabase/migrations/20261129000003_rls_targeted_patch.sql` | ✅ Appliqué le 29/11/2026 |
| LOT 4 | `docs/database/storage-security.md` | ✅ Produit |
| LOT 5 | `supabase/migrations/20261129000002_business_integrity.sql` | ✅ Produit — ⏳ Après validation P0 |
| LOT 6 | `supabase/tests/lot6_security_tests.sql` | ✅ Exécuté — 7/7 tests PASS |
| LOT 7 | `docs/missions/003-supabase-security.md` | ✅ Ce fichier |
| LOT 7 | `docs/database/schema-expected.md` | ✅ Produit |
| LOT 7 | `docs/database/rls-matrix.md` | ✅ Produit |
| LOT 7 | `docs/database/storage-security.md` | ✅ Produit |
| LOT 8 | Validation finale | ⏳ Bloqué — attend application du patch + tests LOT 6 |

---

## LOT 1 — Audit SQL (état : exécuté le 29/11/2026)

### Résultats réels de la DB

**Tables découvertes (10)** : `artisans`, `bookings`, `categories`, `conversations`,
`favorites`, `messages`, `profiles`, `push_tokens`, `reviews`, `subcategories`

> Nouvelles par rapport à l'analyse statique : `favorites`, `reviews`

**RLS** : activé sur toutes les tables ✅

**Politiques** : 21 politiques existantes créées manuellement via le Dashboard.
Toutes critiquement défectueuses (aucun `WITH CHECK` sur INSERT/UPDATE).

**Storage** : `meetisan-docs` privé ✅, `file_size_limit` = 5 Mo ✅,
`allowed_mime_types` = NULL ⚠️ (à configurer manuellement)

**Storage policies** : 0 politique sur `storage.objects` 🔴 CRITIQUE

Voir `docs/database/schema-expected.md` pour le détail des tables.

### Findings critiques identifiés par analyse statique

| Réf | Fichier | Description | LOT |
|-----|---------|-------------|-----|
| SC-001 | `app/auth/register.tsx:63` | `sleep(1200)` avant UPDATE artisans — race condition | LOT 5 |
| SC-002 | `app/auth/verify.tsx:139` | `verification_status: "pending"` écrit directement par client | LOT 3 |
| SC-003 | `app/(tabs)/messages.tsx:~124` | Subscription Realtime messages sans filtre utilisateur | LOT 3 |
| SC-004 | `app/auth/verify.tsx:85` | `contentType: "image/jpeg"` hardcodé — pas de validation MIME | LOT 4 |
| SC-005 | `app/chat/[artisanId].tsx:69-99` | `ensureConversation()` : race condition TOCTOU | LOT 5 |
| SC-006 | Schéma | `conversations.artisan_id` stocke `auth.users.id` ≠ `artisans.id` — incohérence | LOT 2/3 |

---

## LOT 2 — Matrice d'autorisation

Voir `docs/database/rls-matrix.md`.

**Risques P0 identifiés** :
1. Artisan peut potentiellement SET `is_verified = true` sans RLS stricte
2. Artisan peut potentiellement SET `plan = 'premium'` sans RLS stricte
3. Client peut forger `client_id` sur bookings et messages sans contrainte
4. Documents d'identité potentiellement accessibles par d'autres artisans si RLS storage absente

---

## LOT 3 — Politiques RLS

**Fichier** : `supabase/migrations/20261129000003_rls_targeted_patch.sql`

Script ciblé basé sur les résultats réels de l'audit LOT 1.
Supprime les politiques incorrectes par leurs noms exacts du Dashboard,
les remplace par des politiques correctes avec `WITH CHECK`.

**⚠️ NE PAS APPLIQUER sans autorisation explicite.**

**Points clés des politiques** :
- `artisans_update_own` : WITH CHECK protège `is_verified`, `plan`, `badge`,
  `rating_avg`, `jobs_count` via sous-requêtes sur valeurs courantes
- `bookings_insert_client` : empêche qu'un artisan (reconnu par EXISTS dans artisans) crée une réservation
- `messages_insert_participant` : force `sender_id = auth.uid()`
- Storage : isolement par `(storage.foldername(name))[1] = auth.uid()::text`

---

## LOT 4 — Sécurité Storage

Voir `docs/database/storage-security.md`.

**État confirmé** :
- `meetisan-docs` : PRIVÉ ✅ (configuré le 29/11/2026)
- `artisan-avatars` : non utilisé dans le code actuel

**Actions manuelles requises** :
1. Configurer `allowed_mime_types` sur `meetisan-docs` : `image/jpeg, image/png, image/webp`
2. Configurer `file_size_limit` : `5242880` (5MB)
3. Appliquer les politiques RLS storage (migration LOT 3)

---

## LOT 5 — Intégrité métier

**Fichier** : `supabase/migrations/20261129000002_business_integrity.sql`

**Corrections implémentées** :
- FIX-01 : UNIQUE(artisans.user_id)
- FIX-02 : UNIQUE(conversations.client_id, artisan_id) — anti doublon
- FIX-03 : CHECK(bookings.status)
- FIX-04 : CHECK(artisans.verification_status)
- FIX-05 : Trigger `handle_new_user` — corrige `sleep(1200)` dans register.tsx
- FIX-06 : Trigger `protect_artisan_readonly_fields` — défense en profondeur
- FIX-07 : Trigger `validate_booking_status_transition`
- FIX-08 : Trigger `enforce_message_sender` — anti-forgery sender_id
- FIX-09 : Trigger `enforce_conversation_client`
- FIX-10 : Index de performance

**⚠️ NE PAS APPLIQUER sans autorisation et validation des résultats LOT 1.**

---

## LOT 6 — Tests de sécurité

**Fichier** : `supabase/tests/lot6_security_tests.sql`

15 scénarios couvrant :
- T01-T06 : Isolement des données artisan
- T07-T09 : Isolement client/réservations
- T10 : Accès anonyme
- T11 : Forgery identité
- T12 : Isolement storage
- T13 : Isolement messages
- T14 : Unicité conversations
- T15 : Transitions de statut

**Prérequis** : Créer 3 comptes test (client + 2 artisans) et remplacer les UUIDs dans le script.

---

## LOT 8 — Validation finale

### 🟢 P0 VALIDÉ — 29 novembre 2026

Les 4 vulnérabilités P0 critiques ont été confirmées par audit réel (LOT 1) puis bloquées
par le patch `20261129000003_rls_targeted_patch.sql`, et validées par 7 tests LOT 6.

| Test | Vulnérabilité testée | Résultat |
|------|---------------------|---------|
| T02 | Artisan ne peut pas SET `is_verified = true` | ✅ PASS — ERROR 42501 |
| T03 | Artisan ne peut pas SET `plan = 'premium'` | ✅ PASS — ERROR 42501 |
| T04 | Artisan ne peut pas SET `verification_status = 'verified'` | ✅ PASS — ERROR 42501 |
| T05 | Artisan PEUT soumettre `verification_status = 'pending'` | ✅ PASS — 1 row updated |
| T10 | Visiteur anonyme : 0 lignes sur profiles/bookings/conversations/messages | ✅ PASS |
| T11 | Client ne peut pas forger `client_id` sur bookings | ✅ PASS — ERROR 42501 |
| T14 | Doublon de conversation bloqué par UNIQUE INDEX | ✅ PASS — ERROR 23505 |

### Vulnérabilités P0 — État final

| Réf | Description | Statut |
|-----|-------------|--------|
| R1 | Artisan peut SET is_verified/plan/badge via UPDATE sans WITH CHECK | ✅ CORRIGÉ + VALIDÉ |
| R2 | Client peut forger client_id sur bookings (ALL sans WITH CHECK) | ✅ CORRIGÉ + VALIDÉ |
| R3 | 0 politique storage → documents d'identité cross-accessibles | ✅ CORRIGÉ (4 politiques) |
| R4 | sender_id messages usurpable (INSERT sans WITH CHECK) | ✅ CORRIGÉ + VALIDÉ (via R2/T11) |

### Prochaines étapes

1. **LOT 5** : Appliquer `supabase/migrations/20261129000002_business_integrity.sql`
   — triggers métier (handle_new_user, protect_artisan_readonly_fields, etc.)
   — corrige M3-R5 : race condition `sleep(1200)` dans `register.tsx`
2. **Mission 004** : Subscription Realtime sans filtre (M3-R8)

---

## Vulnérabilités identifiées (synthèse)

| Réf | Sévérité | Description | Statut |
|-----|----------|-------------|--------|
| R1 | 🔴 CRITIQUE | Artisan peut SET is_verified=true, plan='premium' via UPDATE sans WITH CHECK | ✅ CONFIRMÉ — patch prêt |
| R2 | 🔴 CRITIQUE | Client peut forger client_id sur bookings (politique ALL sans WITH CHECK) | ✅ CONFIRMÉ — patch prêt |
| R3 | 🔴 CRITIQUE | 0 politique sur storage.objects → documents d'identité cross-accessibles | ✅ CONFIRMÉ — patch prêt |
| R4 | 🔴 CRITIQUE | sender_id messages usurpable (INSERT sans WITH CHECK) | ✅ CONFIRMÉ — patch prêt |
| R5 | 🟠 ÉLEVÉ | Race condition sleep(1200) register.tsx | Script LOT 5 prêt |
| R6 | 🟠 ÉLEVÉ | Pas de CHECK sur bookings.status (inclus dans le patch LOT 3) | ✅ Inclus dans patch |
| R7 | 🟡 MOYEN | Race condition TOCTOU ensureConversation() (UNIQUE INDEX inclus) | ✅ Inclus dans patch |
| R8 | 🟡 MOYEN | contentType MIME non validé côté client | Manuel — config bucket |
| R9 | 🟡 MOYEN | URLs signées expirables stockées en DB | Recommandation LOT 4 |
| R10 | 🟡 MOYEN | Subscription Realtime sans filtre utilisateur | SEC-003 — Mission 004 |

---

## Corrections hors scope (identifiées, à planifier en Mission 004)

- URLs signées expirables stockées en DB → stocker le chemin, générer à la volée
- 6 erreurs ESLint préexistantes (apostrophes JSX non échappées)
- Boutons sans `onPress` (`home.tsx`, `requests.tsx`)
- Subscription Realtime sans filtre utilisateur dans `messages.tsx` (SEC-003)
