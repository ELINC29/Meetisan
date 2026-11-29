# Setup — MEETISAN

## Prérequis

- Node.js 18+
- npm 10+
- Expo CLI : `npm install -g expo-cli` (ou utiliser `npx expo`)
- Un projet Supabase (créer sur [supabase.com](https://supabase.com))

## Installation

```bash
git clone <repo>
cd meetisan
npm install
```

## Configuration

```bash
cp .env.example .env
```

Éditez `.env` et renseignez vos valeurs :

```
EXPO_PUBLIC_SUPABASE_URL=https://votre-projet.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=votre-cle-anon-ici
```

Ces valeurs se trouvent dans : **Supabase Dashboard → Project Settings → API**.

## Démarrage

```bash
npm start          # Metro bundler
npm run android    # Android
npm run ios        # iOS
npm run web        # Web
```

## Tests

```bash
npm test           # Exécuter les tests une fois
npm run test:watch # Mode surveillance
npm run test:ci    # Mode CI avec couverture
```

## Linting

```bash
npm run lint
```

## TypeScript

```bash
npx tsc --noEmit
```

## Configuration Supabase requise

Avant de lancer en production, configurez dans Supabase Dashboard :

1. **Bucket `meetisan-docs` → Private** (documents d'identité sensibles)
   - Storage → meetisan-docs → Paramètres → Accès public : OFF
   - Ajouter une politique RLS pour lecture réservée aux admins

2. **Bucket `artisan-avatars`** peut rester public (photos de profil)

3. **EAS Push Notifications** (optionnel, l'app fonctionne sans) :
   - Installer EAS CLI : `npm install -g eas-cli`
   - `eas init` pour créer un projet
   - Ajouter dans `app.json` : `{ "extra": { "eas": { "projectId": "votre-id" } } }`
