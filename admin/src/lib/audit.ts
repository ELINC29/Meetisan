import { supabase } from "./supabase";
import type { AuditAction } from "@/types/admin";

interface LogParams {
  action: AuditAction;
  resourceType: string;
  resourceId: string;
  reason?: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export async function logAuditEvent(params: LogParams): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase.from("audit_log").insert({
    admin_id: user.id,
    admin_email: user.email,
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId,
    reason: params.reason ?? null,
    result: "success",
    metadata: params.metadata ?? {},
  });

  if (error) {
    console.error("[audit] Échec journalisation:", error.message);
  }
}
