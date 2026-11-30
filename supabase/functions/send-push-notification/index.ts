/**
 * Edge Function : send-push-notification
 * Envoie une notification push Expo à un utilisateur spécifique.
 *
 * STATUT : NON DÉPLOYÉE — nécessite EAS_PROJECT_ID dans les secrets Supabase.
 * Pour activer : supabase secrets set EXPO_ACCESS_TOKEN=<votre_token>
 *                supabase functions deploy send-push-notification
 *
 * Cette fonction est appelée par des triggers SQL ou d'autres Edge Functions.
 * Elle n'est PAS exposée directement au client mobile.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const EXPO_PUSH_API = "https://exp.host/--/api/v2/push/send";

interface PushPayload {
  user_id: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default" | null;
  badge?: number;
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const payload: PushPayload = await req.json();

    // Récupérer les tokens actifs de l'utilisateur
    const { data: tokens, error } = await supabase
      .from("push_tokens")
      .select("token")
      .eq("user_id", payload.user_id)
      .eq("is_active", true);

    if (error || !tokens?.length) {
      return new Response(
        JSON.stringify({ success: false, reason: "no_active_tokens" }),
        { headers: { "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Vérifier préférences de l'utilisateur
    const { data: prefs } = await supabase
      .from("notification_preferences")
      .select("push_enabled")
      .eq("user_id", payload.user_id)
      .single();

    if (prefs && !prefs.push_enabled) {
      return new Response(
        JSON.stringify({ success: false, reason: "push_disabled_by_user" }),
        { headers: { "Content-Type": "application/json" }, status: 200 }
      );
    }

    // Envoyer via l'API Expo (batch)
    const messages = tokens.map((t: { token: string }) => ({
      to: t.token,
      title: payload.title,
      body: payload.body,
      data: payload.data ?? {},
      sound: payload.sound ?? "default",
      badge: payload.badge,
    }));

    const expoResponse = await fetch(EXPO_PUSH_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Authorization: `Bearer ${Deno.env.get("EXPO_ACCESS_TOKEN")}`, // si token requis
      },
      body: JSON.stringify(messages),
    });

    if (!expoResponse.ok) {
      throw new Error(`Expo API error: ${expoResponse.status}`);
    }

    const result = await expoResponse.json();

    // Désactiver les tokens invalides
    const errors: string[] = [];
    result.data?.forEach((item: { status: string; message?: string }, i: number) => {
      if (item.status === "error") {
        errors.push(tokens[i].token);
        if (item.message?.includes("InvalidCredentials") ||
            item.message?.includes("DeviceNotRegistered")) {
          supabase
            .from("push_tokens")
            .update({ is_active: false })
            .eq("token", tokens[i].token)
            .then(() => {});
        }
      }
    });

    return new Response(
      JSON.stringify({ success: true, sent: tokens.length - errors.length, errors }),
      { headers: { "Content-Type": "application/json" }, status: 200 }
    );
  } catch (e) {
    console.error("send-push-notification error:", e);
    return new Response(
      JSON.stringify({ success: false, reason: (e as Error).message }),
      { headers: { "Content-Type": "application/json" }, status: 500 }
    );
  }
});
