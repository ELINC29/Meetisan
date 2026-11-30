# Navigation — Meetisan

## Structure des routes (Expo Router 6)

```
app/
├── _layout.tsx          ← Root layout (AuthProvider, OfflineBanner)
├── auth/
│   ├── login.tsx
│   ├── register.tsx
│   └── verify.tsx
├── (tabs)/              ← Espace client
│   ├── _layout.tsx      ← Tab bar + badge non-lus + push token
│   ├── home.tsx
│   ├── requests.tsx
│   └── messages.tsx
├── (artisan)/           ← Espace artisan
│   ├── _layout.tsx
│   ├── dashboard.tsx
│   ├── missions.tsx
│   ├── messages.tsx
│   └── profile.tsx
├── artisan/
│   └── [id].tsx         ← Profil public artisan
├── chat/
│   ├── [artisanId].tsx  ← Chat client → artisan
│   └── client/
│       └── [conversationId].tsx  ← Chat artisan → client
└── booking/
    └── create.tsx
```

## Résolution de rôle

Le rôle est déterminé depuis la base de données, **jamais** depuis `user_metadata` ni les paramètres URL.

```
useAuth() → supabase.auth.getUser()
         → check table artisans (user_id = auth.uid)
         → check table profiles (id = auth.uid)
         → role: 'artisan' | 'client' | null
```

## Guard de navigation

`NavigationGuard` (`src/components/NavigationGuard.tsx`) :
- Redirige vers `/auth/login` si aucune session
- Redirige vers `/(tabs)/home` pour les clients non redirigés
- Redirige vers `/(artisan)/dashboard` pour les artisans

## OfflineBanner

Montée dans `app/_layout.tsx` via `<OfflineBanner />`, elle est visible sur tous les écrans. Utilise `useNetworkStatus()` et s'anime via `Animated.timing` avec `useNativeDriver: true`.

## Gestion de l'état d'authentification

`AuthProvider` expose `{ user, role, loading }`. Les écrans individuels appellent directement `supabase.auth.getUser()` pour les opérations critiques plutôt que de dépendre uniquement du contexte (protection contre les tokens périmés).
