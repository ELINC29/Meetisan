import { supabase } from './supabase';
import type {
  Conversation,
  ConversationWithParticipants,
  Message,
  MessageAttachment,
  SendMessagePayload,
  CreateConversationPayload,
} from '../types/messaging';

// ─── Conversations ──────────────────────────────────────────────────────────

export async function getConversations(
  role: 'client' | 'artisan'
): Promise<ConversationWithParticipants[]> {
  const query = supabase
    .from('conversations')
    .select(`
      *,
      booking:bookings(id, status, service_type),
      client:profiles!client_id(id, full_name, avatar_url),
      artisan:artisans!artisan_id(id, business_name, avatar_url, user_id)
    `)
    .order('last_message_at', { ascending: false, nullsFirst: false });

  if (role === 'client') {
    query.eq('is_archived_client', false);
  } else {
    query.eq('is_archived_artisan', false);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as ConversationWithParticipants[];
}

export async function getOrCreateConversation(
  payload: CreateConversationPayload
): Promise<Conversation> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('Non authentifié');

  if (payload.booking_id) {
    const { data: existing } = await supabase
      .from('conversations')
      .select('*')
      .eq('artisan_id', payload.artisan_id)
      .eq('booking_id', payload.booking_id)
      .single();
    if (existing) return existing as Conversation;
  } else {
    const { data: existing } = await supabase
      .from('conversations')
      .select('*')
      .eq('artisan_id', payload.artisan_id)
      .is('booking_id', null)
      .single();
    if (existing) return existing as Conversation;
  }

  const { data, error } = await supabase
    .from('conversations')
    .insert({
      client_id: session.session.user.id,
      artisan_id: payload.artisan_id,
      booking_id: payload.booking_id ?? null,
    })
    .select()
    .single();

  if (error) throw error;
  const conv = data as Conversation;

  if (payload.initial_message) {
    await sendMessage({
      conversation_id: conv.id,
      content: payload.initial_message,
      message_type: 'text',
    });
  }

  return conv;
}

export async function archiveConversation(
  conversationId: string,
  role: 'client' | 'artisan'
): Promise<void> {
  const field = role === 'client' ? 'is_archived_client' : 'is_archived_artisan';
  const { error } = await supabase
    .from('conversations')
    .update({ [field]: true })
    .eq('id', conversationId);
  if (error) throw error;
}

// ─── Messages ───────────────────────────────────────────────────────────────

export async function getMessages(
  conversationId: string,
  limit = 50,
  before?: string
): Promise<Message[]> {
  let query = supabase
    .from('messages')
    .select('*, attachments:message_attachments(*)')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (before) {
    query = query.lt('created_at', before);
  }

  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as Message[]).reverse();
}

export async function sendMessage(payload: SendMessagePayload): Promise<Message> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('Non authentifié');

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: payload.conversation_id,
      sender_id: session.session.user.id,
      content: payload.content ?? null,
      message_type: payload.message_type,
      reply_to_id: payload.reply_to_id ?? null,
      metadata: payload.metadata ?? {},
    })
    .select()
    .single();

  if (error) throw error;
  return data as Message;
}

export async function markConversationRead(
  conversationId: string,
  role: 'client' | 'artisan'
): Promise<void> {
  const { error } = await supabase.rpc('mark_conversation_read', {
    p_conversation_id: conversationId,
    p_role: role,
  });
  if (error) throw error;
}

// ─── Pièces jointes ─────────────────────────────────────────────────────────

export async function uploadMessageAttachment(
  messageId: string,
  file: {
    uri: string;
    name: string;
    type: string;
    size?: number;
    durationSeconds?: number;
  },
  bucket: 'meetisan-docs' | 'message-media' = 'meetisan-docs'
): Promise<MessageAttachment> {
  const ext = file.name.split('.').pop() ?? 'bin';
  const path = `messages/${messageId}/${Date.now()}.${ext}`;

  const response = await fetch(file.uri);
  const blob = await response.blob();

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, blob, { contentType: file.type });

  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('message_attachments')
    .insert({
      message_id: messageId,
      storage_bucket: bucket,
      storage_path: path,
      file_name: file.name,
      file_size: file.size ?? null,
      mime_type: file.type,
      duration_seconds: file.durationSeconds ?? null,
    })
    .select()
    .single();

  if (error) throw error;
  return data as MessageAttachment;
}

export async function getAttachmentSignedUrl(
  attachment: MessageAttachment
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(attachment.storage_bucket)
    .createSignedUrl(attachment.storage_path, 3600);
  if (error) throw error;
  return data.signedUrl;
}
