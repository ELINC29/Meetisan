# MEETISAN — Conventions et règles de développement

Projet : Plateforme de mise en relation clients / artisans — Côte d'Ivoire  
Entreprise : MEEKY'S TECH  
Stack : React Native 0.81.5 · Expo SDK 54 · Expo Router 6 · TypeScript strict · Supabase

---

## Architecture

### Structure des routes (Expo Router 6)
- `app/(tabs)/` — Espace client (Accueil, Demandes, Messages)
- `app/(artisan)/` — Espace artisan (Dashboard, Missions, Messages, Profil)
- `app/auth/` — Authentification (login, register, verify)
- `app/artisan/[id].tsx` — Profil public d'un artisan
- `app/messages/[id].tsx` — Conversation détaillée (texte, vocal, image)
- `app/notifications/index.tsx` — Centre de notifications
- `app/notifications/preferences.tsx` — Préférences de notification
- `app/review/[bookingId].tsx` — Soumission d'un avis client
- `app/(artisan)/my-reviews.tsx` — Tableau de bord avis artisan + réponses

### Gestion de l'authentification
- **AuthProvider** (`src/providers/AuthProvider.tsx`) — fournit le contexte global de session
- **useAuth** (`src/hooks/useAuth.ts`) — hook à utiliser dans tous les composants nécessitant l'état d'auth
- **NavigationGuard** (`src/components/NavigationGuard.tsx`) — protège les routes selon le rôle
- Le rôle est résolu depuis la DB (tables `artisans` / `profiles`), jamais depuis des paramètres URL

### Rôles utilisateurs
- `client` → table `profiles`, espace `(tabs)`
- `artisan` → table `artisans`, espace `(artisan)`
- Le rôle ne doit JAMAIS être déterminé depuis `user_metadata` (modifiable par l'utilisateur)

---

## Règles de développement

### Variables d'environnement
- Toute valeur de configuration externe va dans `.env` (non versionné)
- `.env.example` documente les variables requises sans leurs valeurs
- Ne JAMAIS hardcoder d'URL ou de clé dans le code source
- Ne JAMAIS mettre une clé `service_role` dans une variable `EXPO_PUBLIC_*`

### Supabase
- Clé anon uniquement côté client — toute logique sensible va dans des Edge Functions
- La sécurité effective repose sur les politiques RLS — les gardes de navigation sont une couche UX
- Storage `meetisan-docs` DOIT être configuré en "Private" (documents d'identité)
- Storage `artisan-avatars` peut rester public (photos de profil)
- Utiliser `createSignedUrl()` pour les documents sensibles, jamais `getPublicUrl()`

### Notifications push
- EAS projectId requis pour les notifications — son absence ne doit PAS planter l'app
- `registerForPushNotificationsAsync()` retourne un objet `{success, reason|token}`, jamais une exception

### Qualité du code
- TypeScript strict — pas de `as any` sans commentaire justificatif
- Pas de `eslint-disable` globaux
- Chaque nouveau écran doit être protégé par `useAuth()` si il nécessite une session

---

## Tests

Exécuter les tests : `npm test`  
Exécuter en mode CI : `npm run test:ci`

**Baseline : 619 tests minimum · TypeScript : 0 erreur (mobile + admin)**

Les tests couvrent :
- Validation de configuration (`__tests__/config.test.ts`)
- Comportement des notifications push (`__tests__/notifications.test.ts`)
- Types d'authentification et logique de rôle (`__tests__/auth-types.test.ts`)
- RBAC admin, permissions et workflow de certification (`__tests__/admin-rbac.test.ts`)
- Machine à états, calcul devis, RBAC réservations (`__tests__/mission008.test.ts`)
- Sécurité intégration : accès inter-client, immutabilité, anti-auto-validation codes (`__tests__/mission008-integration.test.ts`)
- Communication & notifications : types, préférences, logique push (`__tests__/mission009.test.ts`)
- Avis, réputation Bayésienne, badges, qualité, confiance (`__tests__/mission010.test.ts`)
- Fidélisation, récompenses, maintenance (`__tests__/mission011.test.ts`)
- Monétisation, abonnements, coupons (`__tests__/mission012.test.ts`)
- Design System, composants UI, accessibilité (`__tests__/mission013.test.ts`)
- Audit production, sécurité, non-régression (`__tests__/mission014.test.ts`)
- Storage RLS statique, intégrité relationnelle, messagerie (`__tests__/mission015.test.ts`)

---

## Missions

| Mission | Branche | Statut |
|---------|---------|--------|
| 001 — Audit technique | `master` | Terminée |
| 002 — Sécurisation des fondations | `feat/mission-002-foundations` | Terminée |
| 003 — Sécurité Supabase | `master` | Terminée |
| 004 — Stabilité fonctionnelle | `feat/mission-004-functional-stability` | Terminée |
| 005 — Authentification avancée | `master` | Terminée |
| 006 — Administration, certification, modération | `master` | Terminée |
| 007 — Recherche & Géolocalisation | `master` | Terminée |
| 008 — Réservations, devis, interventions | `master` | Terminée |
| 009 — Communication & Notifications | `master` | Terminée |
| 010 — Avis, réputation, qualité et confiance | `master` | Terminée |
| 011 — Fidélisation, rétention, maintenance, récompenses | `master` | Terminée |
| 012 — Abonnements, monétisation, publicité, infrastructure financière | `master` | Terminée |
| 013 — Design System, identité visuelle et UX premium | `master` | Terminée |
| 014 — Audit qualité, sécurité et préparation production | `master` | Terminée |
| 015 — Correctif Storage, intégrité relationnelle, messagerie | `master` | Terminée |
| 015-B — Final Release (Git, Legal, EAS, Admin, Commercial, Validation) | `master` | Terminée (PR #18 mergée) |

---

## Actions manuelles requises

Voir `docs/security.md` section "Actions manuelles" pour la configuration du bucket Supabase.

### Actions migration 022 (terminées)
- ✅ Bucket `artisan-avatars` créé (Public, 5MB, image/*)
- ✅ Bucket `meetisan-docs` vérifié privé
- ✅ Bucket `message-media` vérifié privé
- ✅ Migration 022 appliquée (02/12/2026)

### Actions migration 023 + 024 (à appliquer en production)
- ⚠️ Appliquer `supabase/migrations/20261204000023_fix_handle_new_user.sql` (correctif trigger profiles)
- ⚠️ Appliquer `supabase/migrations/20261204000024_fix_admin_roles_rls_recursion.sql` (correctif RLS admin)

### Actions en attente (pré-launch)
- ⚠️ Créer compte SuperAdmin (voir `docs/setup/admin-deployment.md`)
- ✅ Configurer EAS — projectId `61ec3151-a123-4e5f-ba16-1f6500e5b91a`, compte `meekys-empire`
- ⚠️ Valider documents juridiques (voir `docs/legal/`) — conseil juridique requis
- ⚠️ Choisir et activer prestataire de paiement — autorisation MEEKY'S TECH requise
