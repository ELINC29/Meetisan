# Résilience réseau — Meetisan

## Architecture de détection réseau

### Couche de sonde (`src/lib/networkProbe.ts`)

Fonction pure `probeNetwork(signal?)` : effectue une requête `HEAD` sur `${EXPO_PUBLIC_SUPABASE_URL}/health`.

| Résultat de la sonde | `isConnected` | `isSupabaseReachable` |
|---|---|---|
| Réponse HTTP (tout statut) | `true` | `status < 500` |
| Réponse HTTP 401 / 403 | `true` | `true` |
| Réponse HTTP 500 / 503 | `true` | `false` |
| `TypeError` (erreur réseau) | `false` | `false` |
| `AbortError` (timeout 5 s) | `false` | `false` |

**Règle clé :** toute réponse HTTP prouve la connectivité Internet. Seules les erreurs réseau (absence de réponse) sont interprétées comme une déconnexion.

### Hook (`src/hooks/useNetworkStatus.ts`)

Retourne `{ isConnected, isSupabaseReachable }`.

Comportements :
- **Anti-probe concurrent** : `probingRef` empêche deux sondes simultanées.
- **Anti-scintillement** : `failuresRef` exige 2 échecs consécutifs avant de passer `isConnected: false`. Un seul succès réactive immédiatement la connexion.
- **Pause arrière-plan** : l'intervalle de vérification est effacé quand `AppState` passe à `background` ou `inactive`, et relancé immédiatement au retour en `active`.
- **Intervalles adaptatifs** : 60 s en ligne, 15 s hors ligne.
- **Nettoyage** : `AbortController` annule la sonde en cours ; `clearTimeout` libère le timer au démontage.

### Bannière hors-ligne (`src/components/OfflineBanner.tsx`)

Affiche une bande animée quand `isConnected === false`. Utilise `Animated.timing` avec `useNativeDriver: true` pour une animation sans impact sur le thread JS.

### Resynchronisation au retour

Chaque écran concerné utilise `wasOfflineRef` :

```typescript
const { isConnected } = useNetworkStatus();
const wasOfflineRef = useRef(false);

useEffect(() => {
  if (!isConnected) { wasOfflineRef.current = true; return; }
  if (!wasOfflineRef.current) return;
  wasOfflineRef.current = false;
  reloadData(); // rechargement ciblé
}, [isConnected]);
```

Écrans concernés :
- `app/chat/[artisanId].tsx` → recharge les messages + marque comme lus
- `app/chat/client/[conversationId].tsx` → idem
- `app/(tabs)/_layout.tsx` → resynchronise le badge non-lus

## Limitations connues

- **Faux positifs possibles** : un portail captif renvoyant une page HTML avec statut 200 sera détecté comme "connecté" alors que l'accès Internet est bloqué.
- **Pas de distinction réelle offline/Supabase-down** : la sonde passe par Supabase. Si l'URL Supabase est indisponible mais l'internet fonctionne, `isConnected` sera `false`. Un double probe (endpoint neutre + Supabase) améliorerait cela mais nécessiterait deux requêtes.
- **Tests d'intégration React** : les comportements liés aux timers, `AppState` et re-rendus du hook nécessitent `renderHook` de `@testing-library/react-native` (non configuré dans l'environnement de test actuel). Ils sont couverts par des tests manuels.
