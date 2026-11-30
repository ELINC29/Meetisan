import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";

interface FlaggedMessage {
  id: string;
  content: string | null;
  message_type: string;
  sender_id: string;
  conversation_id: string;
  created_at: string;
  is_moderated: boolean;
  moderated_at: string | null;
}

export function CommunicationsPage() {
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<FlaggedMessage[]>([]);
  const [stats, setStats] = useState({ total: 0, flagged: 0, conversations: 0 });

  const load = async () => {
    setLoading(true);
    try {
      const [{ data: flagged }, { count: total }, { count: conversations }] = await Promise.all([
        supabase
          .from("messages")
          .select("*")
          .eq("is_moderated", true)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase.from("messages").select("*", { count: "exact", head: true }),
        supabase.from("conversations").select("*", { count: "exact", head: true }),
      ]);
      setMessages((flagged ?? []) as FlaggedMessage[]);
      setStats({ total: total ?? 0, flagged: (flagged ?? []).length, conversations: conversations ?? 0 });
    } finally {
      setLoading(false);
    }
  };

  const moderateMessage = async (id: string) => {
    const { data: session } = await supabase.auth.getSession();
    await supabase
      .from("messages")
      .update({
        is_moderated: true,
        moderated_at: new Date().toISOString(),
        moderated_by: session.session?.user.id ?? null,
      })
      .eq("id", id);
    await load();
  };

  const restoreMessage = async (id: string) => {
    await supabase
      .from("messages")
      .update({ is_moderated: false, moderated_at: null, moderated_by: null })
      .eq("id", id);
    await load();
  };

  useEffect(() => { load(); }, []);

  return (
    <AdminLayout
      title="Communications"
      breadcrumbs={[{ label: "Communications" }]}
    >
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard label="Messages totaux" value={stats.total} />
        <StatCard label="Conversations" value={stats.conversations} />
        <StatCard label="Modérés" value={stats.flagged} variant="danger" />
      </div>

      {/* Moderation queue */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="text-lg font-black text-stone-800">File de modération</h2>
          <button
            onClick={load}
            className="text-sm font-bold text-orange-600 hover:text-orange-700"
          >
            Rafraîchir
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="text-stone-400 font-semibold">Chargement...</div>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <span className="text-4xl">✅</span>
            <p className="text-stone-500 font-semibold">Aucun message à modérer</p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {messages.map((msg) => (
              <div key={msg.id} className="px-6 py-4 flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge
                      variant="warning"
                      label={
                        msg.message_type === "text" ? "Texte" :
                        msg.message_type === "voice" ? "Vocal" :
                        msg.message_type === "image" ? "Image" : msg.message_type
                      }
                    />
                    <span className="text-xs text-stone-400">
                      {new Date(msg.created_at).toLocaleString("fr-FR")}
                    </span>
                  </div>
                  <p className="text-sm text-stone-700 truncate">
                    {msg.content ?? "[Pièce jointe]"}
                  </p>
                  <p className="text-xs text-stone-400 mt-1 font-mono truncate">
                    Conv: {msg.conversation_id}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  {msg.is_moderated ? (
                    <button
                      onClick={() => restoreMessage(msg.id)}
                      className="px-3 py-1.5 text-xs font-bold bg-stone-100 text-stone-700 rounded-lg hover:bg-stone-200"
                    >
                      Restaurer
                    </button>
                  ) : (
                    <button
                      onClick={() => moderateMessage(msg.id)}
                      className="px-3 py-1.5 text-xs font-bold bg-red-100 text-red-700 rounded-lg hover:bg-red-200"
                    >
                      Modérer
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Intégrations externes — statut */}
      <div className="mt-6 bg-amber-50 border border-amber-200 rounded-2xl p-6">
        <h3 className="font-black text-amber-900 mb-3">Intégrations externes</h3>
        <div className="grid grid-cols-3 gap-3">
          <IntegrationCard
            name="Email"
            status="non_configuré"
            description="Requires SMTP/SendGrid API key"
          />
          <IntegrationCard
            name="SMS"
            status="non_configuré"
            description="Requires Twilio or Orange CI API key"
          />
          <IntegrationCard
            name="WhatsApp"
            status="non_configuré"
            description="Requires WhatsApp Business API token"
          />
        </div>
        <p className="text-xs text-amber-700 mt-3">
          Ces intégrations sont architecturées mais nécessitent une configuration dans les secrets Supabase.
          Contacter l'administrateur technique pour les activer.
        </p>
      </div>
    </AdminLayout>
  );
}

function StatCard({
  label, value, variant,
}: {
  label: string;
  value: number;
  variant?: "danger";
}) {
  return (
    <div className={`rounded-2xl p-4 border ${variant === "danger" ? "bg-red-50 border-red-200" : "bg-white border-stone-200"}`}>
      <p className={`text-xs font-bold uppercase tracking-wide ${variant === "danger" ? "text-red-500" : "text-stone-500"}`}>
        {label}
      </p>
      <p className={`text-3xl font-black mt-1 ${variant === "danger" ? "text-red-700" : "text-stone-900"}`}>
        {value.toLocaleString("fr-FR")}
      </p>
    </div>
  );
}

function IntegrationCard({
  name, status, description,
}: {
  name: string;
  status: "actif" | "non_configuré";
  description: string;
}) {
  return (
    <div className="bg-white border border-stone-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-bold text-stone-800">{name}</span>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
          status === "actif" ? "bg-green-100 text-green-700" : "bg-stone-100 text-stone-500"
        }`}>
          {status === "actif" ? "Actif" : "Non configuré"}
        </span>
      </div>
      <p className="text-xs text-stone-500">{description}</p>
    </div>
  );
}
