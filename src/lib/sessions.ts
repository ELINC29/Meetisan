// Utilitaire de gestion des sessions utilisateur
// La table user_sessions doit exister (voir migration 20261130000002_user_sessions.sql)

import { supabase } from "./supabase";

export type SessionEntry = {
  id: string;
  user_id: string;
  device_name: string | null;
  platform: string | null;
  created_at: string;
  last_seen_at: string;
  is_current: boolean;
};

export async function getCurrentSessionInfo(): Promise<{ platform: string; device: string }> {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    platform: session ? "mobile" : "unknown",
    device: "Ce dispositif",
  };
}

export async function listUserSessions(userId: string): Promise<SessionEntry[]> {
  const { data, error } = await supabase
    .from("user_sessions")
    .select("*")
    .eq("user_id", userId)
    .order("last_seen_at", { ascending: false });

  if (error || !data) return [];
  return data as SessionEntry[];
}

export async function upsertSession(userId: string, deviceName: string | null, platform: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;

  await supabase.from("user_sessions").upsert(
    [{
      user_id: userId,
      session_token: session.access_token.slice(-16),
      device_name: deviceName,
      platform,
      last_seen_at: new Date().toISOString(),
    }],
    { onConflict: "session_token" }
  );
}

export async function revokeOtherSessions(userId: string): Promise<{ error: string | null }> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { error: "Non connecté" };

  const currentToken = session.access_token.slice(-16);

  const { error } = await supabase
    .from("user_sessions")
    .delete()
    .eq("user_id", userId)
    .neq("session_token", currentToken);

  return { error: error?.message ?? null };
}
