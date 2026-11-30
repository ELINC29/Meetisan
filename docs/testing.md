# Guide de tests — Meetisan

## Exécution

```bash
npm test               # tous les tests (watch mode)
npm run test:ci        # CI (--passWithNoTests, --forceExit)
```

## Organisation des suites

| Fichier | Couverture |
|---|---|
| `__tests__/config.test.ts` | Variables d'environnement requises |
| `__tests__/notifications.test.ts` | Enregistrement push, retour sans exception |
| `__tests__/auth-types.test.ts` | Types d'authentification, logique de rôle |
| `__tests__/network-resilience.test.ts` | Résilience réseau, brouillons, messagerie, réservations |

## Mocks

### `__mocks__/react-native.js`
- `Platform` : `OS: "ios"` par défaut
- `AppState` : mock avec `addEventListener` / `_emit(state)` / `_reset()`
- `Animated` : stubs sans animation réelle

### `__mocks__/@react-native-async-storage/async-storage.js`
Mock complet CRUD (`getItem`, `setItem`, `removeItem`, `getAllKeys`, etc.) avec `jest.fn()`.

### Variables d'environnement dans les tests
```typescript
process.env.EXPO_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
```

## Conventions

### Tests de fonctions pures
Préférer `probeNetwork`, `loadDraft`, `saveDraft` directement plutôt que les hooks.

### Tests de hooks React
Nécessite `renderHook` de `@testing-library/react-native`. Actuellement non configuré en `testEnvironment: "node"`. À ajouter si les tests d'intégration React deviennent nécessaires (migration vers `testEnvironment: "jsdom"` + `jest-expo` preset).

### Simulé vs réel
Les tests du fichier `network-resilience.test.ts` distinguent :
- **Vérifié** : comportement des fonctions pures via `jest.fn()` sur `global.fetch` et AsyncStorage
- **Simulé / documenté** : comportements liés aux timers React et `AppState` (marqués `[SIMULATED]`)

## Limitation : pas de tests E2E

Les politiques RLS Supabase, les canaux Realtime et les push notifications nécessitent une instance Supabase réelle. Ces comportements sont couverts par des tests manuels documentés dans `docs/security.md`.
