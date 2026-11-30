export type MessageType = 'text' | 'voice' | 'image' | 'file' | 'system';
export type MessageStatus = 'sent' | 'delivered' | 'read';
export type NotificationType =
  | 'new_message'
  | 'booking_update'
  | 'reminder'
  | 'payment'
  | 'system'
  | 'moderation';
export type PushPlatform = 'ios' | 'android' | 'web';

export interface Conversation {
  id: string;
  booking_id: string | null;
  client_id: string;
  artisan_id: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread_count_client: number;
  unread_count_artisan: number;
  is_archived_client: boolean;
  is_archived_artisan: boolean;
  created_at: string;
  updated_at: string;
}

export interface ConversationWithParticipants extends Conversation {
  client?: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  artisan?: {
    id: string;
    business_name: string | null;
    avatar_url: string | null;
    user_id: string;
  };
  booking?: {
    id: string;
    status: string;
    service_type: string | null;
  } | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  message_type: MessageType;
  status: MessageStatus;
  is_moderated: boolean;
  moderated_at: string | null;
  moderated_by: string | null;
  reply_to_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  attachments?: MessageAttachment[];
  reply_to?: Message | null;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  storage_bucket: 'meetisan-docs' | 'message-media';
  storage_path: string;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  duration_seconds: number | null;
  thumbnail_path: string | null;
  created_at: string;
  signed_url?: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  deep_link: string | null;
  created_at: string;
}

export interface PushToken {
  id: string;
  user_id: string;
  token: string;
  platform: PushPlatform | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferences {
  id: string;
  user_id: string;
  push_enabled: boolean;
  email_enabled: boolean;
  sms_enabled: boolean;
  whatsapp_enabled: boolean;
  booking_updates: boolean;
  new_messages: boolean;
  reminders: boolean;
  marketing: boolean;
  quiet_hours_enabled: boolean;
  quiet_hours_start: string;
  quiet_hours_end: string;
  created_at: string;
  updated_at: string;
}

export interface SendMessagePayload {
  conversation_id: string;
  content?: string;
  message_type: MessageType;
  reply_to_id?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateConversationPayload {
  artisan_id: string;
  booking_id?: string;
  initial_message?: string;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: Omit<
  NotificationPreferences,
  'id' | 'user_id' | 'created_at' | 'updated_at'
> = {
  push_enabled: true,
  email_enabled: false,
  sms_enabled: false,
  whatsapp_enabled: false,
  booking_updates: true,
  new_messages: true,
  reminders: true,
  marketing: false,
  quiet_hours_enabled: false,
  quiet_hours_start: '22:00',
  quiet_hours_end: '08:00',
};
