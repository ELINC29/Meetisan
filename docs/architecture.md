# Architecture — MEETISAN

## Stack technique

| Composant | Technologie | Version |
|-----------|-------------|---------|
| Framework mobile | React Native | 0.81.5 |
| SDK | Expo | ~54.0.33 |
| Routage | Expo Router | ~6.0.23 |
| Langage | TypeScript | ~5.9.2 (strict) |
| Backend | Supabase (PostgreSQL + Auth + Realtime + Storage) | @supabase/supabase-js 2.99.3 |
| Notifications | Expo Notifications | ~0.32.16 |
| Stockage local | AsyncStorage | 2.2.0 |

## Structure des fichiers principaux

```
meetisan/
├── app/                          # Routes Expo Router (file-based)
│   ├── _layout.tsx               # Root layout (AuthProvider + NavigationGuard)
│   ├── index.tsx                 # Splash screen
│   ├── onboarding.tsx            # Choix du rôle
│   ├── auth/
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   └── verify.tsx            # Vérification d'identité artisan
│   ├── (tabs)/                   # Espace CLIENT
│   │   ├── _layout.tsx           # Barre onglets client
│   │   ├── home.tsx              # Liste artisans + filtres
│   │   ├── requests.tsx          # Réservations client
│   │   └── messages.tsx          # Conversations client
│   ├── (artisan)/                # Espace ARTISAN
│   │   ├── _layout.tsx           # Barre onglets artisan
│   │   ├── dashboard.tsx         # Tableau de bord
│   │   ├── missions.tsx          # Gestion des missions
│   │   ├── messages.tsx          # Conversations artisan
│   │   ├── profile.tsx           # Vue profil
│   │   └── edit-profile.tsx      # Éditeur profil
│   ├── artisan/[id].tsx          # Profil public artisan
│   ├── booking/create.tsx        # Création de réservation
│   └── chat/
│       ├── [artisanId].tsx       # Chat client → artisan
│       └── client/[conversationId].tsx  # Chat artisan → client
├── src/
│   ├── components/
│   │   └── NavigationGuard.tsx   # Garde de navigation (mission 002)
│   ├── hooks/
│   │   ├── useAuth.ts            # Hook d'authentification (mission 002)
│   │   └── useNotificationNavigation.ts
│   ├── lib/
│   │   ├── supabase.ts           # Client Supabase (env vars)
│   │   └── notifications.ts      # Enregistrement push tokens
│   ├── providers/
│   │   └── AuthProvider.tsx      # Context global d'auth (mission 002)
│   └── types/
│       └── auth.ts               # Types TypeScript pour les rôles (mission 002)
├── __tests__/                    # Tests automatisés
├── docs/                         # Documentation
├── .env.example                  # Template variables d'environnement
├── CLAUDE.md                     # Conventions de développement
└── jest.config.js                # Configuration tests
```

## Tables Supabase

| Table | Description | Lié à |
|-------|-------------|-------|
| `auth.users` | Géré par Supabase | — |
| `profiles` | Données clients | `auth.users.id = profiles.id` |
| `artisans` | Profils artisans | `artisans.user_id = auth.users.id` |
| `categories` | Catégories métiers | — |
| `subcategories` | Sous-catégories | `subcategories.category_id = categories.id` |
| `bookings` | Réservations | `client_id`, `artisan_id` |
| `conversations` | Fils de chat | `client_id`, `artisan_id`, `booking_id` |
| `messages` | Messages | `conversation_id`, `sender_id`, `receiver_id` |
| `push_tokens` | Tokens notifications | `user_id` |

## Flux d'authentification

```
index.tsx → onboarding.tsx → auth/login.tsx
                                   ↓
                      supabase.auth.signInWithPassword()
                                   ↓
                         AuthProvider.onAuthStateChange()
                                   ↓
                         resolveRole(userId)
                        ┌──────────────────────┐
                        │ artisans table ?      │→ role = "artisan"
                        │ profiles table ?      │→ role = "client"
                        └──────────────────────┘
                                   ↓
                         NavigationGuard.useEffect()
                        ┌──────────────────────┐
                        │ artisan → /(artisan)/ │
                        │ client  → /(tabs)/    │
                        └──────────────────────┘
```

## Realtime Supabase

| Écran | Table | Filtre | Statut |
|-------|-------|--------|--------|
| `(artisan)/dashboard.tsx` | `bookings` | `artisan_id=eq.{id}` | ✅ Filtré |
| `(tabs)/_layout.tsx` | `messages` | `receiver_id=eq.{id}` | ✅ Filtré |
| `(artisan)/missions.tsx` | — | — | Pas de Realtime |
| `(tabs)/messages.tsx` | `messages` | ❌ Aucun | ⚠️ À corriger (mission 003) |
| `(tabs)/requests.tsx` | `bookings` | `client_id=eq.{id}` | ✅ Filtré |
