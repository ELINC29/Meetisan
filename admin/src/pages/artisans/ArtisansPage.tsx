import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { SearchInput } from "@/components/ui/SearchInput";
import { Pagination } from "@/components/ui/Pagination";
import { VerificationBadge } from "@/components/ui/StatusBadge";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/lib/supabase";
import type { VerificationStatus } from "@/types/admin";

interface ArtisanRow {
  id: string;
  user_id: string;
  full_name: string;
  phone: string | null;
  specialty: string | null;
  location: string | null;
  is_verified: boolean;
  verification_status: VerificationStatus;
  rating_avg: number | null;
  jobs_count: number;
  created_at: string;
  is_suspended: boolean;
}

const PAGE_SIZE = 20;
const STATUS_FILTERS: { value: "all" | VerificationStatus; label: string }[] = [
  { value: "all", label: "Tous" },
  { value: "pending", label: "En attente" },
  { value: "under_review", label: "En cours" },
  { value: "approved", label: "Approuvés" },
  { value: "rejected", label: "Refusés" },
  { value: "revoked", label: "Révoqués" },
];

export function ArtisansPage() {
  const navigate = useNavigate();
  const [artisans, setArtisans] = useState<ArtisanRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | VerificationStatus>("all");
  const [suspendedFilter, setSuspendedFilter] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchArtisans = useCallback(async () => {
    setIsLoading(true);

    let query = supabase
      .from("artisans")
      .select(
        "id, user_id, full_name, phone, specialty, location, is_verified, verification_status, rating_avg, jobs_count, created_at, is_suspended",
        { count: "exact" }
      );

    if (search.trim()) {
      query = query.or(`full_name.ilike.%${search}%,specialty.ilike.%${search}%`);
    }

    if (statusFilter !== "all") query = query.eq("verification_status", statusFilter);
    if (suspendedFilter) query = query.eq("is_suspended", true);

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (!error) {
      setArtisans((data ?? []) as ArtisanRow[]);
      setTotal(count ?? 0);
    }
    setIsLoading(false);
  }, [search, statusFilter, suspendedFilter, page]);

  useEffect(() => { fetchArtisans(); }, [fetchArtisans]);
  useEffect(() => { setPage(1); }, [search, statusFilter, suspendedFilter]);

  return (
    <AdminLayout title="Gestion des artisans" breadcrumbs={[{ label: "Artisans" }]}>
      {/* Filtres */}
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <SearchInput value={search} onChange={setSearch} placeholder="Nom, spécialité…" />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={suspendedFilter}
              onChange={(e) => setSuspendedFilter(e.target.checked)}
              className="rounded"
            />
            Suspendus uniquement
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === f.value
                  ? "bg-orange-600 text-white"
                  : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner label="Chargement des artisans…" />
        ) : artisans.length === 0 ? (
          <EmptyState icon="👷" title="Aucun artisan trouvé" description="Modifiez vos filtres." />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Artisan</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Spécialité</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Statut</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Missions</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Note</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {artisans.map((a) => (
                  <tr key={a.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center text-sm font-bold text-orange-700">
                          {a.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{a.full_name}</p>
                          {a.is_suspended && (
                            <Badge label="Suspendu" variant="danger" size="sm" />
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{a.specialty ?? "—"}</td>
                    <td className="px-4 py-3">
                      <VerificationBadge status={a.verification_status} />
                    </td>
                    <td className="px-4 py-3 text-gray-600">{a.jobs_count}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {a.rating_avg ? `${a.rating_avg.toFixed(1)} ⭐` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => navigate(`/artisans/${a.id}`)}
                        className="text-orange-600 hover:text-orange-800 font-medium text-xs"
                      >
                        Voir →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination
              page={page}
              totalPages={Math.ceil(total / PAGE_SIZE)}
              total={total}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </AdminLayout>
  );
}
