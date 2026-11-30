import { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { DisputeStatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Pagination } from "@/components/ui/Pagination";
import { supabase } from "@/lib/supabase";
import { logAuditEvent } from "@/lib/audit";
import type { Dispute, DisputeStatus } from "@/types/admin";

const PAGE_SIZE = 20;

const REASON_LABELS: Record<string, string> = {
  not_done: "Travail non réalisé",
  poor_quality: "Mauvaise qualité",
  price_dispute: "Désaccord sur le prix",
  damage: "Dommages causés",
  no_show: "Artisan absent",
  other: "Autre",
};

export function DisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<DisputeStatus | "all">("open");
  const [isLoading, setIsLoading] = useState(true);

  const [selected, setSelected] = useState<Dispute | null>(null);
  const [resolution, setResolution] = useState("");
  const [newStatus, setNewStatus] = useState<DisputeStatus>("resolved");
  const [isActing, setIsActing] = useState(false);

  const fetchDisputes = useCallback(async () => {
    setIsLoading(true);
    let query = supabase.from("disputes").select("*", { count: "exact" });

    if (statusFilter !== "all") query = query.eq("status", statusFilter);
    if (search.trim()) query = query.or(`client_email.ilike.%${search}%,artisan_email.ilike.%${search}%`);

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (!error) {
      setDisputes((data ?? []) as Dispute[]);
      setTotal(count ?? 0);
    }
    setIsLoading(false);
  }, [statusFilter, search, page]);

  useEffect(() => { fetchDisputes(); }, [fetchDisputes]);
  useEffect(() => { setPage(1); }, [statusFilter, search]);

  const handleResolve = async () => {
    if (!selected || !resolution.trim()) return;
    setIsActing(true);

    const { error } = await supabase
      .from("disputes")
      .update({ status: newStatus, resolution, updated_at: new Date().toISOString() })
      .eq("id", selected.id);

    if (!error) {
      await logAuditEvent({
        action: "dispute.resolved",
        resourceType: "dispute",
        resourceId: selected.id,
        reason: resolution,
        metadata: { new_status: newStatus },
      });
      setSelected(null);
      await fetchDisputes();
    }
    setIsActing(false);
  };

  return (
    <AdminLayout title="Centre des litiges" breadcrumbs={[{ label: "Litiges" }]}>
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1">
          <SearchInput value={search} onChange={setSearch} placeholder="Email client ou artisan…" />
        </div>
        <div className="flex gap-2 flex-wrap">
          {(["all", "open", "under_review", "resolved", "closed"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === s ? "bg-orange-600 text-white" : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {s === "all" ? "Tous" : s === "open" ? "Ouverts" : s === "under_review" ? "En cours" : s === "resolved" ? "Résolus" : "Clôturés"}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner label="Chargement des litiges…" />
        ) : disputes.length === 0 ? (
          <EmptyState icon="⚖️" title="Aucun litige" description="Aucun litige correspondant aux filtres." />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Motif</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Client</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Artisan</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Statut</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Date</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {disputes.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900">{REASON_LABELS[d.reason] ?? d.reason}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{d.client_email}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{d.artisan_email}</td>
                    <td className="px-4 py-3"><DisputeStatusBadge status={d.status} /></td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {new Date(d.created_at).toLocaleDateString("fr-FR")}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => { setSelected(d); setResolution(d.resolution ?? ""); setNewStatus("resolved"); }}
                        className="text-orange-600 hover:text-orange-800 font-medium text-xs"
                      >
                        Gérer →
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

      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title="Gérer le litige"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>Annuler</Button>
            <Button onClick={handleResolve} isLoading={isActing}>Enregistrer</Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 text-sm">
              <p className="font-semibold mb-1">{REASON_LABELS[selected.reason] ?? selected.reason}</p>
              <p className="text-gray-600">{selected.description}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Résolution *</label>
              <textarea
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Décision et résolution du litige…"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nouveau statut</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as DisputeStatus)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value="resolved">Résolu</option>
                <option value="closed">Clôturé</option>
                <option value="pending_info">Infos manquantes</option>
                <option value="under_review">En cours</option>
              </select>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
