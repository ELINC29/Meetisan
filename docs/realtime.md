# Canaux Realtime — Meetisan

## Principe

Meetisan utilise les `postgres_changes` de Supabase Realtime pour mettre à jour l'interface sans rechargement manuel.

## Canaux actifs

| Canal | Écran | Filtre | Événement |
|---|---|---|---|
| `realtime-messages-badge-{userId}` | `(tabs)/_layout.tsx` | `receiver_id=eq.{userId}` | `*` → `loadUnread()` |
| `chat-{conversationId}` | `chat/[artisanId].tsx` | `conversation_id=eq.{convId}` | `*` → `loadMessages()` + `markRead()` |
| `artisan-chat-{conversationId}` | `chat/client/[conversationId].tsx` | `conversation_id=eq.{convId}` | `*` → `loadMessages()` + `markRead()` |

## Cycle de vie

```
mount → supabase.channel(...).on(postgres_changes, ...).subscribe()
unmount → supabase.removeChannel(channel)
```

La référence au canal est stockée dans `channelRef` pour s'assurer que le même canal est bien nettoyé au démontage.

## Resynchronisation hors-ligne

Quand `useNetworkStatus()` détecte un retour de connexion (`isConnected: true` après `false`), les écrans de chat rechargent les messages via `loadMessages()`. Cela couvre le cas où des messages ont été envoyés pendant la déconnexion.

Le badge non-lus dans `(tabs)/_layout.tsx` fait de même via `loadUnread()`.

## Limitations

- **Reconnexion canal Realtime** : Supabase gère automatiquement la reconnexion du websocket. Aucune logique supplémentaire n'est nécessaire côté client.
- **Messages manqués hors-ligne** : Le rechargement manuel au retour de connexion compense l'absence de messages reçus pendant la déconnexion. Pas de file d'attente locale.
- **RLS** : Les politiques RLS garantissent que chaque utilisateur ne reçoit que les messages qui lui sont destinés, indépendamment des canaux Realtime.
