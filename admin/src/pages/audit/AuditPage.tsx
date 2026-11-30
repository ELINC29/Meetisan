import { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { SearchInput } from "@/components/ui/SearchInput";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Pagination } from "@/components/ui/Pagination";
import { supabase } from "@/lib/supabase";
import type { AuditEntry, AuditAction } from "@/types/admin";

const PAGE_SIZE = 25;

const ACTION_LABELS: Record<AuditAction, string> = {
  "artisan.certified": "Artisan certifié",
  "artisan.rejected": "Artisan refusé",
  "artisan.revoked": "Certification révoquée",
  "artisan.correction_requested": "Correction demandée",
  "document.viewed": "Document consulté",
  "user.suspended": "Compte suspendu",
  "user.reactivated": "Compte réactivé",
  "admin.permission_changed": "Permission modifiée",
  "report.handled": "Signalement traité",
  "dispute.resolved": "Litige résolu",
  "setting.changed": "Paramètre modifié",
  "admin.created": "Admin créé",
  "admin.deactivated": "Admin désactivé",
};

const ACTION_VARIANTS: Partial<Record<AuditAction, "success" | "danger" | "warning" | "info">> = {
  "artisan.certified": "success",
  "artisan.rejected": "danger",
  "artisan.revoked": "danger",
  "user.suspended": "danger",
  "user.reactivated": "success",
  "dispute.resolved": "success",
  "report.handled": "warning",
  "document.viewed": "info",
};

export function AuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const fetchEntries = useCallback(async () => {
    setIsLoading(true);

    let query = supabase
      .from("audit_log")
      .select("*", { count: "exact" });

    if (search.trim()) {
      query = query.or(`admin_email.ilike.%${search}%,resource_id.ilike.%${search}%`);
    }

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (!error) {
      setEntries((data ?? []) as AuditEntry[]);
      setTotal(count ?? 0);
    }
    setIsLoading(false);
  }, [search, page]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);
  useEffect(() => { setPage(1); }, [search]);

  const exportCSV = async () => {
    const { data } = await supabase
      .from("audit_log")
      .select("admin_email, action, resource_type, resource_id, reason, result, created_at")
      .order("created_at", { ascending: false })
      .limit(1000);

    if (!data) return;

    const headers = ["Admin", "Action", "Ressource", "ID", "Motif", "Résultat", "Date"];
    const rows = data.map((e) => [
      e.admin_email, e.action, e.resource_type, e.resource_id,
      e.reason ?? "", e.result, new Date(e.created_at).toLocaleString("fr-FR"),
    ]);

    const csv = [headers, ...rows].map((r) => r.map((v: string) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit_log_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout title="Journal d'audit" breadcrumbs={[{ label: "Audit" }]}>
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1">
          <SearchInput value={search} onChange={setSearch} placeholder="Admin, ID ressource…" />
        </div>
        <button
          onClick={exportCSV}
          className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          ⬇️ Exporter CSV
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner label="Chargement du journal…" />
        ) : entries.length === 0 ? (
          <EmptyState icon="📋" title="Journal vide" description="Aucune action administrative enregistrée." />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Date</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Admin</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Action</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Ressource</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Motif</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Résultat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {entries.map((e) => (
                  <tr key={e.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(e.created_at).toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700">{e.admin_email}</td>
                    <td className="px-4 py-3">
                      <Badge
                        label={ACTION_LABELS[e.action] ?? e.action}
                        variant={ACTION_VARIANTS[e.action] ?? "neutral"}
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {e.resource_type} · <span className="font-mono">{e.resource_id.slice(0, 8)}…</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 max-w-xs truncate">{e.reason ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Badge label={e.result} variant={e.result === "success" ? "success" : "danger"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={Math.ceil(total / PAGE_SIZE)} total={total} pageSize={PAGE_SIZE} onPageChange={setPage} />
          </>
        )}
      </div>
    </AdminLayout>
  );
}
