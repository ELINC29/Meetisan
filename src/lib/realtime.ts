import { supabase } from './supabase';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Message, AppNotification, Conversation } from '../types/messaging';

export type RealtimeMessageHandler = (message: Message) => void;
export type RealtimeNotificationHandler = (notif: AppNotification) => void;
export type RealtimeConversationHandler = (conv: Conversation) => void;

/**
 * Écoute les nouveaux messages d'une conversation en temps réel.
 * Retourne la fonction de cleanup (à appeler dans useEffect return).
 */
export function subscribeToMessages(
  conversationId: string,
  onInsert: RealtimeMessageHandler,
  onUpdate?: RealtimeMessageHandler
): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`messages:${conversationId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => onInsert(payload.new as Message)
    );

  if (onUpdate) {
    channel.on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => onUpdate(payload.new as Message)
    );
  }

  channel.subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Écoute les mises à jour des conversations d'un utilisateur.
 * Couvre INSERT et UPDATE pour la liste des conversations.
 */
export function subscribeToConversations(
  userId: string,
  role: 'client' | 'artisan',
  onUpdate: RealtimeConversationHandler
): () => void {
  const filter =
    role === 'client'
      ? `client_id=eq.${userId}`
      : undefined; // artisan_id est un UUID d'artisan, pas user_id — filtrer côté app

  const channelConfig = filter
    ? { event: '*' as const, schema: 'public', table: 'conversations', filter }
    : { event: '*' as const, schema: 'public', table: 'conversations' };

  const channel: RealtimeChannel = supabase
    .channel(`conversations:${userId}`)
    .on('postgres_changes', channelConfig, (payload) => {
      onUpdate(payload.new as Conversation);
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Écoute les nouvelles notifications in-app d'un utilisateur.
 */
export function subscribeToNotifications(
  userId: string,
  onInsert: RealtimeNotificationHandler
): () => void {
  const channel: RealtimeChannel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => onInsert(payload.new as AppNotification)
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
