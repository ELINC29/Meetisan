import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { SearchInput } from "@/components/ui/SearchInput";
import { Pagination } from "@/components/ui/Pagination";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/lib/supabase";

interface ClientRow {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  created_at: string;
  is_suspended: boolean;
}

const PAGE_SIZE = 20;

export function ClientsPage() {
  const navigate = useNavigate();
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "active" | "suspended">("all");

  const fetchClients = useCallback(async () => {
    setIsLoading(true);

    let query = supabase
      .from("profiles")
      .select("id, full_name, created_at, is_suspended", { count: "exact" });

    if (search.trim()) {
      query = query.or(`full_name.ilike.%${search}%`);
    }

    if (filter === "suspended") query = query.eq("is_suspended", true);
    if (filter === "active") query = query.eq("is_suspended", false);

    const { data, count, error } = await query
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (!error) {
      setClients((data ?? []) as ClientRow[]);
      setTotal(count ?? 0);
    }
    setIsLoading(false);
  }, [search, filter, page]);

  useEffect(() => { fetchClients(); }, [fetchClients]);

  useEffect(() => { setPage(1); }, [search, filter]);

  return (
    <AdminLayout title="Gestion des clients" breadcrumbs={[{ label: "Clients" }]}>
      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="flex-1">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Rechercher par nom…"
          />
        </div>
        <div className="flex gap-2">
          {(["all", "active", "suspended"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? "bg-orange-600 text-white"
                  : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {f === "all" ? "Tous" : f === "active" ? "Actifs" : "Suspendus"}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner label="Chargement des clients…" />
        ) : clients.length === 0 ? (
          <EmptyState
            icon="👥"
            title="Aucun client trouvé"
            description={search ? "Essayez un autre terme de recherche." : "Aucun client inscrit."}
          />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Client</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Téléphone</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Inscrit le</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Statut</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {clients.map((client) => (
                  <tr key={client.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center text-sm font-bold text-orange-700">
                          {(client.full_name ?? "?").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{client.full_name ?? "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{client.phone ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {new Date(client.created_at).toLocaleDateString("fr-FR")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        label={client.is_suspended ? "Suspendu" : "Actif"}
                        variant={client.is_suspended ? "danger" : "success"}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => navigate(`/clients/${client.id}`)}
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
