import { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { TicketStatusBadge } from "@/components/ui/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Pagination } from "@/components/ui/Pagination";
import { supabase } from "@/lib/supabase";
import { useAdminContext } from "@/contexts/AdminContext";
import type { SupportTicket, TicketMessage, TicketStatus } from "@/types/admin";

const PAGE_SIZE = 20;

const PRIORITY_VARIANTS = {
  low: "neutral" as const,
  medium: "warning" as const,
  high: "danger" as const,
  urgent: "danger" as const,
};

const PRIORITY_LABELS = { low: "Faible", medium: "Moyenne", high: "Haute", urgent: "Urgent" };

export function SupportPage() {
  const { adminUser } = useAdminContext();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "all">("open");
  const [isLoading, setIsLoading] = useState(true);

  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [replyText, setReplyText] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [newStatus, setNewStatus] = useState<TicketStatus>("in_progress");
  const [isActing, setIsActing] = useState(false);

  const fetchTickets = useCallback(async () => {
    setIsLoading(true);
    let query = supabase.from("support_tickets").select("*", { count: "exact" });

    if (statusFilter !== "all") query = query.eq("status", statusFilter);
    if (search.trim()) query = query.or(`subject.ilike.%${search}%,author_email.ilike.%${search}%`);

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (!error) {
      setTickets((data ?? []) as SupportTicket[]);
      setTotal(count ?? 0);
    }
    setIsLoading(false);
  }, [statusFilter, search, page]);

  const fetchMessages = useCallback(async (ticketId: string) => {
    const { data } = await supabase
      .from("ticket_messages")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("created_at", { ascending: true });
    setMessages((data ?? []) as TicketMessage[]);
  }, []);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);
  useEffect(() => { setPage(1); }, [statusFilter, search]);

  const openTicket = async (ticket: SupportTicket) => {
    setSelected(ticket);
    setNewStatus(ticket.status === "open" ? "in_progress" : ticket.status);
    setReplyText("");
    setIsInternal(false);
    await fetchMessages(ticket.id);
  };

  const handleReply = async () => {
    if (!selected || !adminUser || !replyText.trim()) return;
    setIsActing(true);

    await supabase.from("ticket_messages").insert({
      ticket_id: selected.id,
      sender_id: adminUser.user_id,
      sender_email: adminUser.email,
      is_internal: isInternal,
      content: replyText,
    });

    await supabase
      .from("support_tickets")
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq("id", selected.id);

    setReplyText("");
    await fetchMessages(selected.id);
    await fetchTickets();
    setIsActing(false);
  };

  return (
    <AdminLayout title="Centre de support" breadcrumbs={[{ label: "Support" }]}>
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1">
          <SearchInput value={search} onChange={setSearch} placeholder="Sujet, email auteur…" />
        </div>
        <div className="flex gap-2 flex-wrap">
          {(["all", "open", "in_progress", "resolved"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === s ? "bg-orange-600 text-white" : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {s === "all" ? "Tous" : s === "open" ? "Ouverts" : s === "in_progress" ? "En cours" : "Résolus"}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner label="Chargement des tickets…" />
        ) : tickets.length === 0 ? (
          <EmptyState icon="🎧" title="Aucun ticket" description="Aucun ticket correspondant aux filtres." />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Sujet</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Auteur</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Priorité</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Statut</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Date</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900 max-w-xs truncate">{t.subject}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{t.author_email}</td>
                    <td className="px-4 py-3">
                      <Badge label={PRIORITY_LABELS[t.priority]} variant={PRIORITY_VARIANTS[t.priority]} />
                    </td>
                    <td className="px-4 py-3"><TicketStatusBadge status={t.status} /></td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {new Date(t.created_at).toLocaleDateString("fr-FR")}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openTicket(t)}
                        className="text-orange-600 hover:text-orange-800 font-medium text-xs"
                      >
                        Ouvrir →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} total={total} pageSize={PAGE_SIZE} onPageChange={setPage} />
          </>
        )}
      </div>

      {/* Modal ticket */}
      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.subject ?? "Ticket"}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>Fermer</Button>
            <Button onClick={handleReply} isLoading={isActing} disabled={!replyText.trim()}>
              Envoyer
            </Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            {/* Fil de messages */}
            <div className="space-y-3 max-h-64 overflow-y-auto">
              <div className="bg-gray-50 rounded-lg p-3 text-sm">
                <p className="font-medium text-gray-700 mb-1">Message initial</p>
                <p className="text-gray-600">{selected.description}</p>
              </div>
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg p-3 text-sm ${
                    m.is_internal
                      ? "bg-yellow-50 border border-yellow-200"
                      : m.sender_id === adminUser?.user_id
                      ? "bg-orange-50 ml-8"
                      : "bg-white border border-gray-200 mr-8"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-xs text-gray-700">{m.sender_email}</span>
                    {m.is_internal && <Badge label="Note interne" variant="warning" size="sm" />}
                    <span className="text-xs text-gray-400 ml-auto">
                      {new Date(m.created_at).toLocaleDateString("fr-FR")}
                    </span>
                  </div>
                  <p className="text-gray-700">{m.content}</p>
                </div>
              ))}
            </div>

            {/* Réponse */}
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder={isInternal ? "Note interne (non visible par l'utilisateur)…" : "Réponse à l'utilisateur…"}
            />
            <div className="flex items-center justify-between gap-4">
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                  className="rounded"
                />
                Note interne
              </label>
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-600">Changer statut :</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as TicketStatus)}
                  className="text-xs border border-gray-300 rounded px-2 py-1"
                >
                  <option value="open">Ouvert</option>
                  <option value="in_progress">En cours</option>
                  <option value="waiting_user">Attente utilisateur</option>
                  <option value="resolved">Résolu</option>
                  <option value="closed">Clôturé</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
