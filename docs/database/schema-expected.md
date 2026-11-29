# MEETISAN — Schéma DB attendu (d'après analyse du code source)

**Mission 003 — LOT 1**  
**Date** : 29 novembre 2026  
**Méthode** : Analyse statique des fichiers TypeScript (aucun accès direct à la DB)

> ⚠️ Ce schéma est **inféré depuis le code source**, pas extrait de la base.
> Le script `supabase/audit/lot1_inspect.sql` permet de comparer ce schéma
> attendu avec le schéma réel.

---

## Table `artisans`

| Colonne | Type inféré | Nullable | Remarque |
|---------|-------------|----------|----------|
| `id` | UUID | NOT NULL | PK |
| `user_id` | UUID | NOT NULL | FK → auth.users(id), UNIQUE |
| `full_name` | TEXT | nullable | |
| `phone` | TEXT | nullable | PRIVÉ |
| `city` | TEXT | nullable | |
| `quartier` | TEXT | nullable | |
| `address_precision` | TEXT | nullable | PRIVÉ |
| `bio` | TEXT | nullable | |
| `rating_avg` | NUMERIC | nullable | Calculé par backend — lecture seule client |
| `jobs_count` | INT | nullable | Calculé par backend — lecture seule client |
| `plan` | TEXT | nullable | 'free', 'premium' — lecture seule client |
| `badge` | TEXT | nullable | Lecture seule client |
| `verification_status` | TEXT | nullable | 'none', 'pending', 'verified', 'rejected' |
| `is_verified` | BOOLEAN | nullable | Lecture seule client |
| `avatar_url` | TEXT | nullable | URL signée 7j (meetisan-docs) |
| `id_card_url` | TEXT | nullable | URL signée 7j — CONFIDENTIEL |
| `selfie_url` | TEXT | nullable | URL signée 7j — CONFIDENTIEL |
| `is_available` | BOOLEAN | nullable | Modifiable par l'artisan |
| `base_price` | NUMERIC | nullable | |
| `subcategory_id` | UUID | nullable | FK → subcategories(id) |
| `category_id` | UUID | nullable | FK → categories(id) ⚠️ redondant ? |
| `created_at` | TIMESTAMPTZ | nullable | DEFAULT now() |

**Indexs attendus** :
- `UNIQUE (user_id)` — 1 profil artisan par utilisateur

---

## Table `profiles`

| Colonne | Type inféré | Nullable | Remarque |
|---------|-------------|----------|----------|
| `id` | UUID | NOT NULL | PK = auth.users.id |
| `full_name` | TEXT | nullable | |
| `city` | TEXT | nullable | |
| `quartier` | TEXT | nullable | |

---

## Table `categories`

| Colonne | Type inféré | Nullable | Remarque |
|---------|-------------|----------|----------|
| `id` | UUID | NOT NULL | PK |
| `name` | TEXT | NOT NULL | |

---

## Table `subcategories`

| Colonne | Type inféré | Nullable | Remarque |
|---------|-------------|----------|----------|
| `id` | UUID | NOT NULL | PK |
| `name` | TEXT | NOT NULL | |
| `category_id` | UUID | nullable | FK → categories(id) |

---

## Table `bookings`

| Colonne | Type inféré | Nullable | Remarque |
|---------|-------------|----------|----------|
| `id` | UUID | NOT NULL | PK |
| `client_id` | UUID | nullable | FK → auth.users(id) ⚠️ PAS profiles(id) |
| `artisan_id` | UUID | nullable | FK → artisans(id) ⚠️ PAS auth.users(id) |
| `description` | TEXT | nullable | |
| `address` | TEXT | nullable | |
| `scheduled_at` | TIMESTAMPTZ | nullable | |
| `is_express` | BOOLEAN | nullable | DEFAULT false |
| `status` | TEXT | nullable | 'pending', 'accepted', 'cancelled', 'completed' |
| `created_at` | TIMESTAMPTZ | nullable | DEFAULT now() |

**⚠️ Incohérence de nommage** : `bookings.artisan_id` → `artisans.id` (UUID interne)
mais `conversations.artisan_id` → `artisans.user_id` (UUID auth).

**Indexs attendus** :
- `INDEX (client_id)` — performances
- `INDEX (artisan_id)` — performances
- `CHECK (status IN ('pending','accepted','cancelled','completed'))`

---

## Table `conversations`

| Colonne | Type inféré | Nullable | Remarque |
|---------|-------------|----------|----------|
| `id` | UUID | NOT NULL | PK |
| `client_id` | UUID | NOT NULL | FK → auth.users(id) |
| `artisan_id` | UUID | NOT NULL | FK → auth.users(id) ⚠️ = artisans.user_id, PAS artisans.id |
| `booking_id` | UUID | nullable | FK → bookings(id) |
| `created_at` | TIMESTAMPTZ | NOT NULL | DEFAULT now() |

**⚠️ Naming confusion** : `conversations.artisan_id` stocke `artisans.user_id`
(l'UUID auth de l'artisan), et NON `artisans.id` (la PK de la table artisans).
Cette incohérence doit être documentée pour éviter des bugs dans les politiques RLS.

**Indexs attendus** :
- `UNIQUE (client_id, artisan_id)` — anti race condition / doublon
- `INDEX (artisan_id)` — performances

---

## Table `messages`

| Colonne | Type inféré | Nullable | Remarque |
|---------|-------------|----------|----------|
| `id` | UUID | NOT NULL | PK |
| `conversation_id` | UUID | NOT NULL | FK → conversations(id) |
| `sender_id` | UUID | NOT NULL | FK → auth.users(id) — doit = auth.uid() |
| `receiver_id` | UUID | NOT NULL | FK → auth.users(id) |
| `content` | TEXT | NOT NULL | |
| `created_at` | TIMESTAMPTZ | NOT NULL | DEFAULT now() |
| `is_read` | BOOLEAN | NOT NULL | DEFAULT false |

**Indexs attendus** :
- `INDEX (conversation_id)` — performances (lecture par conversation)
- `INDEX (receiver_id)` — performances (comptage non-lus)

---

## Table `push_tokens` (hypothétique — non visible dans le code)

| Colonne | Type inféré | Nullable | Remarque |
|---------|-------------|----------|----------|
| `id` | UUID | NOT NULL | PK |
| `user_id` | UUID | NOT NULL | FK → auth.users(id) |
| `token` | TEXT | NOT NULL | Token Expo Push |
| `platform` | TEXT | nullable | 'ios', 'android' |
| `created_at` | TIMESTAMPTZ | nullable | DEFAULT now() |

**À confirmer** : Cette table pourrait ne pas exister encore si les push tokens
ne sont pas persistés en base (ils pourraient n'être que locaux côté app).

---

## Triggers attendus

| Trigger | Table | Événement | Fonction | But |
|---------|-------|-----------|----------|-----|
| `on_auth_user_created` | `auth.users` | AFTER INSERT | `handle_new_user()` | Crée ligne artisans/profiles automatiquement |
| `artisans_readonly_fields` | `artisans` | BEFORE UPDATE | `protect_artisan_readonly_fields()` | Protège is_verified, plan, badge, etc. |
| `bookings_status_transition` | `bookings` | BEFORE UPDATE | `validate_booking_status_transition()` | Valide les transitions de statut |
| `messages_enforce_sender` | `messages` | BEFORE INSERT | `enforce_message_sender()` | Force sender_id = auth.uid() |
| `conversations_enforce_client` | `conversations` | BEFORE INSERT | `enforce_conversation_client()` | Force client_id = auth.uid() |

---

## Vues attendues

Aucune vue identifiée dans le code source. Le code fait des requêtes directes
avec `.select()` Supabase.

---

## Publications Realtime identifiées dans le code

| Table | Fichier | Type de subscription | Problème |
|-------|---------|---------------------|----------|
| `messages` | `app/chat/[artisanId].tsx:155` | `postgres_changes`, filtré par `conversation_id` | ✅ Filtre conversation_id présent |
| `bookings` | `app/(artisan)/dashboard.tsx` | `postgres_changes`, filtré par `artisan_id` | ⚠️ À vérifier (artisan_id = artisans.id, pas user_id) |
| `messages` | `app/(tabs)/messages.tsx` | `postgres_changes` | ⚠️ Subscription sans filtre utilisateur (SEC-003) |
