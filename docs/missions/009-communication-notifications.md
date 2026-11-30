# Mission 009 — Communication & Notifications

**Branche** : `feat/mission-009-communication-notifications`  
**Statut** : En cours (en attente de validation + merge)  
**Baseline** : 234 tests · 0 erreur TypeScript

---

## Objectif

Implémenter le système de messagerie temps réel, les notifications push et in-app, les préférences de notification et l'administration des communications pour la plateforme Meetisan.

---

## Livrables

### Base de données (migrations)

| Migration | Fichier | Contenu |
|-----------|---------|---------|
| 014 | `20261130000014_communication.sql` | Tables conversations, messages, notifications, push_tokens, préférences · triggers · RPC mark_conversation_read |
| 015 | `20261130000015_communication_security.sql` | Rappels automatiques 24h avant intervention · cleanup_old_notifications (service_role) |

**Tables créées :**
- `conversations` — fil entre client et artisan (optionnellement lié à une réservation)
- `messages` — texte, vocal, image, fichier, système · statut delivered/read · modération
- `message_attachments` — pièces jointes avec bucket (meetisan-docs ou message-media)
- `notifications` — notifications in-app par utilisateur
- `push_tokens` — tokens Expo par device (upsert sur conflit token)
- `notification_preferences` — préférences granulaires par utilisateur

### Bibliothèques TypeScript

| Fichier | Rôle |
|---------|------|
| `src/types/messaging.ts` | Types Conversation, Message, AppNotification, NotificationPreferences + constantes |
| `src/lib/messaging.ts` | CRUD conversations et messages (getConversations, sendMessage, markConversationRead…) |
| `src/lib/notifications.ts` | Notifications in-app + tokens push + préférences (réécriture avec backward-compat) |
| `src/lib/pushNotifications.ts` | registerForPushNotificationsAsync isolé (pas de dépendance circulaire) |
| `src/lib/realtime.ts` | Subscriptions Supabase Realtime (messages, conversations, notifications) |

### Écrans mobiles

| Route | Écran |
|-------|-------|
| `app/(tabs)/messages.tsx` | Liste des conversations (client) — Realtime |
| `app/(artisan)/messages.tsx` | Liste des conversations (artisan) — Realtime |
| `app/messages/[id].tsx` | Conversation détaillée : texte, vocal (expo-av), image (expo-image-picker), Realtime |
| `app/notifications/index.tsx` | Centre de notifications avec deep_link navigation |
| `app/notifications/preferences.tsx` | Préférences push/email/SMS/WhatsApp/heures silencieuses |

### Admin Center

| Fichier | Rôle |
|---------|------|
| `admin/src/pages/communications/CommunicationsPage.tsx` | Stats messages · file de modération · statut intégrations externes |

Route admin : `/communications` (permission `reports.manage`)

### Edge Function (non déployée)

`supabase/functions/send-push-notification/index.ts`

> **STATUT : NON DÉPLOYÉE** — nécessite `EXPO_ACCESS_TOKEN` dans les secrets Supabase.  
> Pour activer : `supabase secrets set EXPO_ACCESS_TOKEN=<token>` puis `supabase functions deploy send-push-notification`

---

## Architecture de sécurité

- **RLS PERMISSIVE** sur toutes les tables — les utilisateurs ne voient que leurs propres données
- **Pièces jointes sensibles** (messages vocaux) → bucket `meetisan-docs` (private) + `createSignedUrl()`
- **Images publiques** → bucket `message-media`
- **Notifications** → triggers DB (pas de polling côté client)
- **Push** → architecture prête, NON activée (aucun service payant activé)
- **Rappels automatiques** → trigger `create_intervention_reminder` (24h avant intervention planifiée)
- **Nettoyage TTL** → `cleanup_old_notifications()` via service_role, 90 jours

---

## Intégrations externes (architecturées, non configurées)

| Canal | Statut | Prérequis |
|-------|--------|-----------|
| Email | `non_configuré` | Clé API SendGrid ou SMTP |
| SMS | `non_configuré` | Clé API Twilio ou Orange CI |
| WhatsApp | `non_configuré` | Token WhatsApp Business API |

Ces canaux sont visibles dans l'Admin Center (Communications > Intégrations externes) mais désactivés par défaut dans `NotificationPreferences`.

---

## Tests

**Suite** : `__tests__/mission009.test.ts` — 43 tests

| Groupe | Tests |
|--------|-------|
| Types Conversation | 4 |
| Types Message (5 types) | 7 |
| Types Notification (6 types) | 5 |
| Préférences par défaut | 10 |
| Logique conversations | 5 |
| Logique résultat push | 4 |
| Notifications lues/non lues | 2 |
| Deep links | 2 |
| Notifications système | 2 |
| Test ne lève jamais d'exception | 1 |
| Résilience (messages sans réseau) | 1 |

---

## Actions manuelles requises

1. Appliquer les migrations 014 et 015 sur Supabase
2. Créer le bucket `message-media` (semi-public, images uniquement)
3. Optionnel — activer les notifications push :
   ```bash
   supabase secrets set EXPO_ACCESS_TOKEN=<votre_token>
   supabase functions deploy send-push-notification
   ```
4. Optionnel — configurer les intégrations email/SMS/WhatsApp dans les secrets Supabase

---

## Contraintes respectées

- Aucun service payant activé
- Aucun envoi de notification simulé (architecture prête, non activée)
- Aucune donnée fictive présentée comme réelle
- service_role jamais intégré dans l'application mobile
- RLS non désactivée
- Aucune migration appliquée en production sans autorisation
