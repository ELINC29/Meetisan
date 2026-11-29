# Mission 002 — Sécurisation et consolidation des fondations

**Date** : 29 novembre 2026  
**Branche** : `feat/mission-002-foundations`  
**Statut** : Terminée

---

## Périmètre

Sécurisation des fondations du projet MEETISAN, sur la base de l'audit Mission 001.  
Modifications autorisées dans le cadre strict des 10 sections définies dans le brief.

---

## 1. Préservation du projet

- Snapshot initial committé sur `master` : `55d3300`
- Branche de travail créée : `feat/mission-002-foundations`
- Aucune suppression de fichier existant

---

## 2. Externalisation des credentials Supabase

**Problème** : URL et clé anon Supabase hardcodées dans `src/lib/supabase.ts`

**Solution** :
- `src/lib/supabase.ts` : lecture depuis `process.env.EXPO_PUBLIC_SUPABASE_URL` et `process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY`, avec erreur explicative si absents
- `.env` créé (non versionné) avec les valeurs réelles
- `.env.example` créé (versionné) comme template
- `.gitignore` complété pour exclure `.env` et variantes

**Vérification sécurité** : La clé est de rôle `anon`, pas `service_role`. Aucun secret serveur dans le code client.

---

## 3. Gestion centralisée de l'authentification

**Nouveaux fichiers** :

| Fichier | Rôle |
|---------|------|
| `src/types/auth.ts` | Types TypeScript : `UserRole`, `AuthUser`, `AuthState`, `AuthContextValue` |
| `src/providers/AuthProvider.tsx` | Context global de session avec `resolveRole()` depuis la DB |
| `src/hooks/useAuth.ts` | Hook `useAuth()` avec vérification de contexte |

**Principe** : Le rôle est résolu depuis les tables `artisans` / `profiles`, jamais depuis `user_metadata`.

---

## 4. Protection des routes

**Nouveau fichier** : `src/components/NavigationGuard.tsx`

Protège toutes les routes selon l'état d'authentification et le rôle :

| Situation | Redirection |
|-----------|-------------|
| Non authentifié sur route protégée | `/onboarding` |
| Client sur espace artisan `(artisan)/` | `/(tabs)/home` |
| Artisan sur espace client `(tabs)/` | `/(artisan)/dashboard` |
| Authentifié sur page publique | Espace correspondant au rôle |

`app/_layout.tsx` modifié pour envelopper l'app dans `<AuthProvider>` et intégrer `<NavigationGuard />`.

---

## 5. Vérification d'identité artisan

**Fichier modifié** : `app/auth/verify.tsx`

**Bug corrigé (B3)** : Bouton "Faire plus tard" redirigait vers `/(tabs)/home` (espace client) au lieu de `/(artisan)/dashboard`.

**Sécurité (SEC-002)** : `uploadImage()` utilise désormais `createSignedUrl()` avec expiry 7 jours au lieu de `getPublicUrl()`. L'URL publique permanente est supprimée.

> PRÉREQUIS MANUEL : Le bucket `meetisan-docs` doit être configuré en mode **Private** dans le Supabase Dashboard. Voir `docs/security.md`.

---

## 6. Robustesse des notifications push

**Fichier modifié** : `src/lib/notifications.ts`

**Bug corrigé (B5)** : Absence de `projectId` EAS ne provoque plus d'exception fatale.

`registerForPushNotificationsAsync()` retourne désormais un objet typé `PushRegistrationResult` :
```ts
{ success: true; token: string }
| { success: false; reason: "not_a_device" | "permission_denied" | "no_eas_project_id" | "unknown" }
```

`app/(tabs)/_layout.tsx` adapté pour gérer ce nouveau type de retour sans crash.

---

## 7. Infrastructure de tests

**Fichiers créés** :

| Fichier | Contenu |
|---------|---------|
| `jest.config.js` | Config Jest avec `testEnvironment: "node"`, babel-preset-expo, moduleNameMapper |
| `__mocks__/react-native.js` | Mock minimal de Platform |
| `__mocks__/@react-native-async-storage/async-storage.js` | Mock AsyncStorage (sans `window`) |
| `__mocks__/react-native-url-polyfill-auto.js` | No-op pour le polyfill URL |
| `__tests__/config.test.ts` | 3 tests — validation des variables d'environnement |
| `__tests__/notifications.test.ts` | 4 tests — dégradation gracieuse sans EAS |
| `__tests__/auth-types.test.ts` | 8 tests — types TypeScript et logique de rôle |
| `package.json` | Scripts `test`, `test:watch`, `test:ci` ajoutés |

**Résultats** : 15/15 tests passent (3 suites).

**Note technique** : Les mocks Jest pour modules React Native nécessitent `__esModule: true` pour que `_interopRequireDefault` / `_interopRequireWildcard` de babel ne crée pas de couche `.default` supplémentaire.

---

## 8. Documentation technique

| Fichier | Contenu |
|---------|---------|
| `CLAUDE.md` | Conventions, règles d'architecture, règles de sécurité, instructions de test |
| `docs/setup.md` | Installation, configuration, lancement |
| `docs/security.md` | Modèle de sécurité, actions manuelles, table des vulnérabilités |
| `docs/architecture.md` | Schéma d'architecture, tables Supabase, flux d'authentification |
| `docs/missions/001-audit.md` | Résumé de la Mission 001 |
| `docs/missions/002-foundations.md` | Ce fichier |

---

## 9. Validation

### TypeScript
```
tsc --noEmit → 0 erreurs (après exclusion de app-example/)
```

### ESLint
```
16 problèmes préexistants (hors scope Mission 002) :
  - 6 erreurs : apostrophes non échappées dans JSX (login, register, verify, index, onboarding)
  - 10 warnings : exhaustive-deps et no-unused-vars dans écrans préexistants
0 problèmes introduits par Mission 002
```

### Tests
```
Test Suites: 3 passed, 3 total
Tests:       15 passed, 15 total
```

---

## 10. Corrections de bugs

| Réf | Fichier | Description |
|-----|---------|-------------|
| B1 | `app/(artisan)/_layout.tsx` | `TabsEmoji` retournait `<></>` → icônes invisibles |
| B2 | `app/(artisan)/profile.tsx` | Bouton "Modifier le profil" sans `onPress` |
| B3 | `app/auth/verify.tsx` | Bouton "Faire plus tard" → mauvais espace |
| B4-partiel | `app/(artisan)/_layout.tsx` | Onglet "Messages" manquant dans la barre artisan |
| B5 | `src/lib/notifications.ts` | EAS projectId absent → crash |

---

## Blocages manuels Supabase

Deux actions requièrent un accès direct au Dashboard Supabase :

1. **Bucket `meetisan-docs` → Private** (sécurité documents d'identité — CRITIQUE)
2. **Bucket `artisan-avatars`** : peut rester Public (photos de profil)

Voir `docs/security.md` → section "Actions manuelles requises".

---

## État git final

```
Branche  : feat/mission-002-foundations
Commit   : (à créer — commit de livraison Mission 002)
Fichiers modifiés : 8
Fichiers créés    : 19
```

---

## Préparation Mission 003

Éléments identifiés pour la prochaine mission :

- Subscription Realtime messages sans filtre dans `app/(tabs)/messages.tsx` (SEC-003)
- Boutons "Trouver →" et "Voir tout →" sans `onPress` dans `app/(tabs)/home.tsx` (B4)
- Boutons "Annuler la réservation" sans action dans `app/(tabs)/requests.tsx`
- Correction des 6 erreurs ESLint préexistantes (apostrophes non échappées)
