import { supabase } from "./supabase";
import type { AdminNotificationType, AdminRole } from "@/types/admin";

interface CreateNotificationParams {
  type: AdminNotificationType;
  title: string;
  body: string;
  link?: string;
  targetRole?: AdminRole;
  targetUserId?: string;
}

export async function createAdminNotification(params: CreateNotificationParams): Promise<void> {
  const { error } = await supabase.from("admin_notifications").insert({
    type: params.type,
    title: params.title,
    body: params.body,
    link: params.link ?? null,
    is_read: false,
    target_role: params.targetRole ?? null,
    target_user_id: params.targetUserId ?? null,
  });

  if (error) {
    console.error("[notifications] Échec création notification:", error.message);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .eq("id", id);
}

export async function markAllRead(userId: string): Promise<void> {
  await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .or(`target_user_id.eq.${userId},target_role.is.null`);
}
