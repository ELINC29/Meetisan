# Mission 003 — Sécurité Supabase, autorisations et intégrité des données

**Date de début** : 29 novembre 2026  
**Branche** : `feat/mission-003-supabase-security`  
**Priorité** : P0 — Critique  
**Statut** : 🔄 En cours — En attente d'exécution du script LOT 1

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
| LOT 1 | `supabase/audit/lot1_inspect.sql` | ✅ Produit — ⏳ En attente d'exécution |
| LOT 1 | `docs/database/schema-expected.md` | ✅ Produit |
| LOT 2 | `docs/database/rls-matrix.md` | ✅ Produit |
| LOT 3 | `supabase/migrations/20261129000001_rls_policies.sql` | ✅ Produit — ⏳ En attente d'autorisation |
| LOT 4 | `docs/database/storage-security.md` | ✅ Produit |
| LOT 5 | `supabase/migrations/20261129000002_business_integrity.sql` | ✅ Produit — ⏳ En attente d'autorisation |
| LOT 6 | `supabase/tests/lot6_security_tests.sql` | ✅ Produit — ⏳ En attente d'exécution |
| LOT 7 | `docs/missions/003-supabase-security.md` | ✅ Ce fichier |
| LOT 7 | `docs/database/schema-expected.md` | ✅ Produit |
| LOT 7 | `docs/database/rls-matrix.md` | ✅ Produit |
| LOT 7 | `docs/database/storage-security.md` | ✅ Produit |
| LOT 8 | Validation finale | ⏳ Bloqué — attend exécution des scripts |

---

## LOT 1 — Audit SQL (état : en attente d'exécution)

### Action requise

**Exécuter `supabase/audit/lot1_inspect.sql`** dans le SQL Editor de Supabase Dashboard
et transmettre les résultats.

### Schéma attendu (d'après analyse du code)

Tables identifiées : `artisans`, `profiles`, `categories`, `subcategories`,
`bookings`, `conversations`, `messages`, (`push_tokens` ?)

Voir `docs/database/schema-expected.md` pour le détail.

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

**Fichier** : `supabase/migrations/20261129000001_rls_policies.sql`

Politiques définies pour : `profiles`, `artisans`, `categories`, `subcategories`,
`bookings`, `conversations`, `messages`, `push_tokens`, Storage `meetisan-docs`,
Storage `artisan-avatars`.

**⚠️ NE PAS APPLIQUER sans autorisation et validation des résultats LOT 1.**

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

### État actuel : BLOQUÉ

La validation finale est bloquée en attente de :
1. Exécution de `supabase/audit/lot1_inspect.sql` → résultats transmis
2. Validation du schéma réel vs attendu
3. Autorisation d'appliquer les migrations
4. Exécution des tests LOT 6 avec comptes test réels

### Prochaines étapes

1. **Utilisateur** : Exécuter `supabase/audit/lot1_inspect.sql` et transmettre les résultats
2. **Claude** : Analyser les écarts schéma réel vs attendu, ajuster les migrations si nécessaire
3. **Utilisateur** : Autoriser l'application des migrations en production
4. **Claude** : Fournir la commande d'application et accompagner la validation
5. **Utilisateur** : Exécuter les tests LOT 6 et transmettre les résultats
6. **Claude** : Émettre le verdict final P0 VALIDÉ / P0 PARTIEL / P0 BLOQUÉ

---

## Vulnérabilités identifiées (synthèse)

| Réf | Sévérité | Description | Statut |
|-----|----------|-------------|--------|
| R1 | 🔴 CRITIQUE | Artisan peut SET is_verified = true (si RLS absente) | Script LOT 3 prêt |
| R2 | 🔴 CRITIQUE | Artisan peut SET plan = 'premium' (si RLS absente) | Script LOT 3 prêt |
| R3 | 🔴 CRITIQUE | Client peut forger client_id sur bookings/messages | Script LOT 3+5 prêt |
| R4 | 🔴 CRITIQUE | Documents d'identité accessibles sans isolation owner (storage) | Script LOT 3 prêt |
| R5 | 🟠 ÉLEVÉ | verification_status = 'verified' settable par client (si RLS absente) | Script LOT 3 prêt |
| R6 | 🟠 ÉLEVÉ | Race condition sleep(1200) register.tsx | Script LOT 5 prêt |
| R7 | 🟠 ÉLEVÉ | Pas de CHECK sur bookings.status | Script LOT 5 prêt |
| R8 | 🟡 MOYEN | Race condition TOCTOU ensureConversation() | Script LOT 5 prêt |
| R9 | 🟡 MOYEN | contentType MIME non validé côté client | SEC-004 — doc LOT 4 |
| R10 | 🟡 MOYEN | URLs signées expirables stockées en DB | Recommandation LOT 4 |
| R11 | 🟡 MOYEN | Subscription Realtime sans filtre utilisateur | SEC-003 — LOT 3 |

**Note** : Toutes ces vulnérabilités sont potentielles — leur existence réelle dépend
des politiques RLS actuellement en place, à confirmer via LOT 1.

---

## Corrections hors scope (identifiées, à planifier en Mission 004)

- URLs signées expirables stockées en DB → stocker le chemin, générer à la volée
- 6 erreurs ESLint préexistantes (apostrophes JSX non échappées)
- Boutons sans `onPress` (`home.tsx`, `requests.tsx`)
- Subscription Realtime sans filtre utilisateur dans `messages.tsx` (SEC-003)
