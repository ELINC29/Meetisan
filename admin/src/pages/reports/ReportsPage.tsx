import { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ReportStatusBadge } from "@/components/ui/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Pagination } from "@/components/ui/Pagination";
import { supabase } from "@/lib/supabase";
import { logAuditEvent } from "@/lib/audit";
import type { Report, ReportStatus, ReportPriority } from "@/types/admin";

const PAGE_SIZE = 20;

const PRIORITY_LABELS: Record<ReportPriority, string> = {
  low: "Faible",
  medium: "Moyenne",
  high: "Haute",
  critical: "Critique",
};

const PRIORITY_VARIANTS = {
  low: "neutral" as const,
  medium: "warning" as const,
  high: "danger" as const,
  critical: "danger" as const,
};

const CATEGORY_LABELS: Record<string, string> = {
  fake_profile: "Faux profil",
  scam: "Escroquerie",
  inappropriate_behavior: "Comportement inapproprié",
  suspicious_document: "Document suspect",
  problematic_service: "Prestation problématique",
  abusive_content: "Contenu abusif",
  identity_theft: "Usurpation d'identité",
  other: "Autre",
};

export function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReportStatus | "all">("open");
  const [isLoading, setIsLoading] = useState(true);

  const [selected, setSelected] = useState<Report | null>(null);
  const [decision, setDecision] = useState("");
  const [newStatus, setNewStatus] = useState<ReportStatus>("resolved");
  const [isActing, setIsActing] = useState(false);

  const fetchReports = useCallback(async () => {
    setIsLoading(true);
    let query = supabase
      .from("reports")
      .select("*", { count: "exact" });

    if (statusFilter !== "all") query = query.eq("status", statusFilter);
    if (search.trim()) query = query.ilike("description", `%${search}%`);

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (!error) {
      setReports((data ?? []) as Report[]);
      setTotal(count ?? 0);
    }
    setIsLoading(false);
  }, [statusFilter, search, page]);

  useEffect(() => { fetchReports(); }, [fetchReports]);
  useEffect(() => { setPage(1); }, [statusFilter, search]);

  const handleResolve = async () => {
    if (!selected || !decision.trim()) return;
    setIsActing(true);

    const { error } = await supabase
      .from("reports")
      .update({ status: newStatus, decision, updated_at: new Date().toISOString() })
      .eq("id", selected.id);

    if (!error) {
      await logAuditEvent({
        action: "report.handled",
        resourceType: "report",
        resourceId: selected.id,
        reason: decision,
        metadata: { new_status: newStatus },
      });
      setSelected(null);
      await fetchReports();
    }
    setIsActing(false);
  };

  return (
    <AdminLayout title="Signalements" breadcrumbs={[{ label: "Signalements" }]}>
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1">
          <SearchInput value={search} onChange={setSearch} placeholder="Rechercher dans les signalements…" />
        </div>
        <div className="flex gap-2 flex-wrap">
          {(["all", "open", "under_review", "resolved", "dismissed"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === s
                  ? "bg-orange-600 text-white"
                  : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {s === "all" ? "Tous" : s === "open" ? "Ouverts" : s === "under_review" ? "En cours" : s === "resolved" ? "Résolus" : "Rejetés"}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner label="Chargement des signalements…" />
        ) : reports.length === 0 ? (
          <EmptyState icon="🚨" title="Aucun signalement" description="Aucun signalement correspondant aux filtres." />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Catégorie</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Priorité</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Statut</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Auteur</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Date</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {CATEGORY_LABELS[r.category] ?? r.category}
                    </td>
                    <td className="px-4 py-3">
                      <Badge label={PRIORITY_LABELS[r.priority]} variant={PRIORITY_VARIANTS[r.priority]} />
                    </td>
                    <td className="px-4 py-3"><ReportStatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 text-xs text-gray-500">{r.author_email}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {new Date(r.created_at).toLocaleDateString("fr-FR")}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => { setSelected(r); setDecision(""); setNewStatus("resolved"); }}
                        className="text-orange-600 hover:text-orange-800 font-medium text-xs"
                      >
                        Traiter →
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
        title="Traiter le signalement"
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
              <p className="font-semibold mb-1">{CATEGORY_LABELS[selected.category]}</p>
              <p className="text-gray-600">{selected.description}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Décision *</label>
              <textarea
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Décision et justification…"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nouveau statut</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as ReportStatus)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              >
                <option value="resolved">Résolu</option>
                <option value="dismissed">Rejeté</option>
                <option value="under_review">En traitement</option>
              </select>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
