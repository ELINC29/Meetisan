# MEETISAN — Matrice d'autorisation (LOT 2)

**Mission 003 — Sécurité Supabase**  
**Date** : 29 novembre 2026  
**Source** : Analyse statique du code source (aucun accès DB direct)

> ⚠️ Cette matrice est construite depuis le code source et doit être validée
> contre le schéma réel via le script `supabase/audit/lot1_inspect.sql`.

---

## Rôles définis

| Rôle | Description | Identification |
|------|-------------|----------------|
| `anon` | Visiteur non authentifié | Pas de session Supabase |
| `client` | Utilisateur client authentifié | `auth.uid()` présent dans `profiles` |
| `artisan_unverified` | Artisan non vérifié | `artisans.is_verified = false` |
| `artisan_verified` | Artisan vérifié | `artisans.is_verified = true` |
| `artisan_self` | L'artisan accède à son propre profil | `artisans.user_id = auth.uid()` |
| `service_role` | Backend (Edge Functions, admin) | Clé `service_role` — jamais côté mobile |

> Note de conception : Le code mobile résout le rôle client/artisan depuis la DB
> (`profiles` / `artisans`), mais côté RLS Supabase il n'existe que `anon` et
> `authenticated`. La distinction client/artisan dans les politiques se fait par
> sous-requêtes (ex. `EXISTS(SELECT 1 FROM artisans WHERE user_id = auth.uid())`).

---

## Note sur les clés étrangères (naming critique)

```
bookings.client_id  → auth.users.id      (l'UUID auth du client)
bookings.artisan_id → artisans.id        (l'UUID PK de la table artisans)

conversations.client_id  → auth.users.id (l'UUID auth du client)
conversations.artisan_id → auth.users.id (l'UUID auth de l'artisan = artisans.user_id)
                           ⚠️  PAS artisans.id  — incohérence de nommage à documenter
```

---

## Table `profiles`

| Opération | anon | client (own) | client (other) | artisan | service_role |
|-----------|------|--------------|----------------|---------|--------------|
| SELECT    | ✗    | ✓            | ✗              | ✗ †    | ✓            |
| INSERT    | ✗    | Via trigger  | ✗              | ✗       | ✓            |
| UPDATE    | ✗    | ✓ (champs safe) | ✗           | ✗       | ✓            |
| DELETE    | ✗    | ✗            | ✗              | ✗       | ✓            |

† Un artisan n'a pas de profil dans `profiles` (table clients uniquement).

---

## Table `artisans`

| Opération | anon | client | artisan (own) | artisan (other) | service_role |
|-----------|------|--------|---------------|-----------------|--------------|
| SELECT (champs publics) | Vérifié uniquement | Vérifié uniquement | ✓ | Vérifié uniquement | ✓ |
| SELECT (id_card_url, selfie_url) | ✗ | ✗ | ✓ | ✗ | ✓ |
| INSERT | ✗ | ✗ | Via trigger | ✗ | ✓ |
| UPDATE (phone, city, bio, avatar_url, is_available, base_price) | ✗ | ✗ | ✓ | ✗ | ✓ |
| UPDATE `is_verified` | ✗ | ✗ | ✗ | ✗ | ✓ |
| UPDATE `verification_status` → `pending` | ✗ | ✗ | ✓ (depuis none/rejected) | ✗ | ✓ |
| UPDATE `verification_status` → `verified`/`rejected` | ✗ | ✗ | ✗ | ✗ | ✓ |
| UPDATE `plan`, `badge` | ✗ | ✗ | ✗ | ✗ | ✓ |
| UPDATE `rating_avg`, `jobs_count` | ✗ | ✗ | ✗ | ✗ | ✓ |
| DELETE | ✗ | ✗ | ✗ | ✗ | ✓ |

**Champs publics** : `id`, `full_name`, `city`, `quartier`, `bio`, `rating_avg`,
`is_verified`, `avatar_url`, `is_available`, `base_price`, `subcategory_id`, `category_id`

**Champs privés** : `id_card_url`, `selfie_url`, `phone`, `address_precision`

---

## Table `categories` / `subcategories`

| Opération | anon | client | artisan | service_role |
|-----------|------|--------|---------|--------------|
| SELECT    | ✓    | ✓      | ✓       | ✓            |
| INSERT    | ✗    | ✗      | ✗       | ✓            |
| UPDATE    | ✗    | ✗      | ✗       | ✓            |
| DELETE    | ✗    | ✗      | ✗       | ✓            |

---

## Table `bookings`

| Opération | anon | client (own) | client (other) | artisan (assigned) | artisan (other) | service_role |
|-----------|------|--------------|----------------|-------------------|-----------------|--------------|
| SELECT    | ✗    | ✓            | ✗              | ✓                 | ✗               | ✓            |
| INSERT    | ✗    | ✓ (client_id=auth.uid(), status=pending) | ✗ | ✗ | ✗ | ✓ |
| UPDATE `status` → `cancelled` | ✗ | ✓ (si pending) | ✗ | ✓ (si pending) | ✗ | ✓ |
| UPDATE `status` → `accepted` | ✗ | ✗ | ✗ | ✓ (si pending) | ✗ | ✓ |
| UPDATE `status` → `completed` | ✗ | ✗ | ✗ | ✓ (si accepted) | ✗ | ✓ |
| UPDATE `client_id`, `artisan_id` | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ |
| DELETE    | ✗    | ✗            | ✗              | ✗                 | ✗               | ✓            |

**Rappel FK** : `bookings.artisan_id` = `artisans.id` (UUID de la table artisans)
→ Politiques RLS artisan : `artisan_id IN (SELECT id FROM artisans WHERE user_id = auth.uid())`

---

## Table `conversations`

| Opération | anon | client (own) | client (other) | artisan (own) | artisan (other) | service_role |
|-----------|------|--------------|----------------|--------------|-----------------|--------------|
| SELECT    | ✗    | ✓            | ✗              | ✓            | ✗               | ✓            |
| INSERT    | ✗    | ✓ (client_id=auth.uid()) | ✗ | ✗ | ✗ | ✓ |
| UPDATE    | ✗    | ✗            | ✗              | ✗            | ✗               | ✓            |
| DELETE    | ✗    | ✗            | ✗              | ✗            | ✗               | ✓            |

**Rappel** : `conversations.artisan_id` = `artisans.user_id` = `auth.users.id`
→ Politique SELECT artisan : `artisan_id = auth.uid()`

---

## Table `messages`

| Opération | anon | participant (own) | non-participant | service_role |
|-----------|------|-------------------|-----------------|--------------|
| SELECT    | ✗    | ✓                 | ✗               | ✓            |
| INSERT    | ✗    | ✓ (sender_id=auth.uid()) | ✗         | ✓            |
| UPDATE `is_read` | ✗ | ✓ (receiver_id=auth.uid()) | ✗ | ✓ |
| UPDATE autres champs | ✗ | ✗ | ✗ | ✓ |
| DELETE    | ✗    | ✗                 | ✗               | ✓            |

**Participant** = `sender_id = auth.uid() OR receiver_id = auth.uid()`
**Contrainte critique** : conversation doit appartenir à l'utilisateur (via sous-requête conversations)

---

## Table `push_tokens` (attendue)

| Opération | anon | owner | other | service_role |
|-----------|------|-------|-------|--------------|
| SELECT    | ✗    | ✓     | ✗     | ✓            |
| INSERT    | ✗    | ✓     | ✗     | ✓            |
| UPDATE    | ✗    | ✓     | ✗     | ✓            |
| DELETE    | ✗    | ✓     | ✗     | ✓            |

---

## Storage — Bucket `meetisan-docs` (PRIVÉ)

| Opération | anon | client | artisan (own path) | artisan (other path) | service_role |
|-----------|------|--------|---------------------|----------------------|--------------|
| SELECT (URL signée) | ✗ | ✗ | ✓ | ✗ | ✓ |
| INSERT    | ✗    | ✗      | ✓                   | ✗                    | ✓            |
| UPDATE    | ✗    | ✗      | ✓                   | ✗                    | ✓            |
| DELETE    | ✗    | ✗      | ✓                   | ✗                    | ✓            |

**Path** : `{auth.uid()}/avatar.jpg`, `{auth.uid()}/id_card.jpg`, `{auth.uid()}/selfie.jpg`
→ Isolement : `(storage.foldername(name))[1] = auth.uid()::text`

---

## Storage — Bucket `artisan-avatars` (PUBLIC)

| Opération | anon | client | artisan (own) | artisan (other) | service_role |
|-----------|------|--------|---------------|-----------------|--------------|
| SELECT    | ✓    | ✓      | ✓             | ✓               | ✓            |
| INSERT    | ✗    | ✗      | ✓             | ✗               | ✓            |
| UPDATE    | ✗    | ✗      | ✓             | ✗               | ✓            |
| DELETE    | ✗    | ✗      | ✓             | ✗               | ✓            |

> ⚠️ Note : Le code source (verify.tsx) uploade les 3 fichiers (avatar, id_card, selfie)
> dans `meetisan-docs`, pas `artisan-avatars`. La distinction entre les deux buckets
> doit être clarifiée — `artisan-avatars` semble prévu pour les avatars publics futurs.

---

## Risques prioritaires (P0)

| Réf | Table | Risque | Impact |
|-----|-------|--------|--------|
| R1 | artisans | Artisan peut SET `verification_status = 'verified'` directement | CRITIQUE |
| R2 | artisans | Artisan peut SET `is_verified = true` directement | CRITIQUE |
| R3 | artisans | Artisan peut SET `plan = 'premium'` sans payer | ÉLEVÉ |
| R4 | bookings | Client peut forger `client_id` → impersonification | CRITIQUE |
| R5 | messages | Expéditeur peut forger `sender_id` | CRITIQUE |
| R6 | meetisan-docs | Artisan peut accéder aux documents d'identité d'un autre artisan | CRITIQUE |
| R7 | conversations | Race condition TOCTOU sur `ensureConversation()` | MOYEN |
| R8 | bookings | Pas de contrainte CHECK sur transitions de statut | ÉLEVÉ |
