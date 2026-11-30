import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from './supabase';
import type {
  AppNotification,
  NotificationPreferences,
  PushToken,
  PushPlatform,
} from '../types/messaging';

// ─── Push registration (backward-compat export) ─────────────────────────────

export type PushRegistrationResult =
  | { success: true; token: string }
  | { success: false; reason: string };

export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (!Device.isDevice) {
    return { success: false, reason: "not_a_device" };
  }

  // EAS projectId requis — son absence retourne une erreur gracieuse
  type ExtraConfig = { eas?: { projectId?: string } };
  const extraConfig = Constants.expoConfig?.extra as ExtraConfig | undefined;
  const projectId: string | undefined =
    extraConfig?.eas?.projectId ?? Constants.easConfig?.projectId;

  if (!projectId) {
    return { success: false, reason: "no_eas_project_id" };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return { success: false, reason: "permission_denied" };
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Meetisan",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#F35B04",
      });
    }

    const platform =
      Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";

    await supabase.from("push_tokens").upsert(
      { token, platform, is_active: true },
      { onConflict: "token" }
    );

    return { success: true, token };
  } catch (e) {
    const reason = e instanceof Error ? e.message : "unknown_error";
    return { success: false, reason };
  }
}

// ─── Notifications in-app ───────────────────────────────────────────────────

export async function getNotifications(
  limit = 30,
  unreadOnly = false
): Promise<AppNotification[]> {
  let query = supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (unreadOnly) {
    query = query.eq('is_read', false);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as AppNotification[];
}

export async function getUnreadCount(): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);
  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', notificationId);
  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('is_read', false);
  if (error) throw error;
}

// ─── Préférences ────────────────────────────────────────────────────────────

export async function getNotificationPreferences(): Promise<NotificationPreferences | null> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .single();

  if (error && error.code === 'PGRST116') return null;
  if (error) throw error;
  return data as NotificationPreferences;
}

export async function upsertNotificationPreferences(
  prefs: Partial<Omit<NotificationPreferences, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
): Promise<NotificationPreferences> {
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) throw new Error('Non authentifié');

  const { data, error } = await supabase
    .from('notification_preferences')
    .upsert(
      { user_id: session.session.user.id, ...prefs },
      { onConflict: 'user_id' }
    )
    .select()
    .single();

  if (error) throw error;
  return data as NotificationPreferences;
}

// ─── Tokens push ────────────────────────────────────────────────────────────

export async function registerPushToken(
  token: string,
  platform: PushPlatform
): Promise<void> {
  const { error } = await supabase
    .from('push_tokens')
    .upsert(
      { token, platform, is_active: true },
      { onConflict: 'token' }
    );
  if (error) throw error;
}

export async function deactivatePushToken(token: string): Promise<void> {
  const { error } = await supabase
    .from('push_tokens')
    .update({ is_active: false })
    .eq('token', token);
  if (error) throw error;
}

export async function getActivePushTokens(): Promise<PushToken[]> {
  const { data, error } = await supabase
    .from('push_tokens')
    .select('*')
    .eq('is_active', true);
  if (error) throw error;
  return (data ?? []) as PushToken[];
}
