// LOT 16 — Centre de supervision des réservations et interventions
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/lib/supabase";

interface BookingRow {
  id: string;
  status: string;
  booking_type: string;
  description: string;
  address: string | null;
  commune: string | null;
  urgency_level: string | null;
  created_at: string;
  scheduled_at: string | null;
  client_id: string;
  artisan_id: string | null;
}

interface BookingStats {
  total: number;
  pending: number;
  in_progress: number;
  completed: number;
  cancelled: number;
  disputed: number;
}

const STATUS_LABEL: Record<string, string> = {
  draft: "Brouillon", pending: "En attente", accepted: "Acceptée",
  rejected: "Refusée", quote_pending: "Devis demandé", quote_sent: "Devis envoyé",
  quote_accepted: "Devis accepté", scheduled: "Planifiée",
  on_the_way: "En route", arrived: "Sur place", in_progress: "En cours",
  completion_pending: "Clôture en attente", completed: "Terminée",
  cancelled: "Annulée", disputed: "Litige", closed: "Clôturée",
};

const STATUS_COLOR: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  in_progress: "bg-orange-100 text-orange-800",
  completed: "bg-blue-100 text-blue-800",
  cancelled: "bg-gray-100 text-gray-600",
  disputed: "bg-red-200 text-red-900",
  closed: "bg-gray-100 text-gray-500",
};

function formatDate(val: string) {
  return new Date(val).toLocaleDateString("fr-FR", { dateStyle: "short" });
}

export function BookingsPage() {
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [stats, setStats] = useState<BookingStats>({ total: 0, pending: 0, in_progress: 0, completed: 0, cancelled: 0, disputed: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 25;

  useEffect(() => {
    fetchData();
  }, [filterStatus, page]);

  const fetchData = async () => {
    setIsLoading(true);

    const [totalRes, pendingRes, inProgressRes, completedRes, cancelledRes, disputedRes] = await Promise.all([
      supabase.from("bookings").select("*", { count: "exact", head: true }),
      supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("bookings").select("*", { count: "exact", head: true }).in("status", ["on_the_way", "arrived", "in_progress"]),
      supabase.from("bookings").select("*", { count: "exact", head: true }).in("status", ["completed", "closed"]),
      supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "cancelled"),
      supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "disputed"),
    ]);

    setStats({
      total: totalRes.count ?? 0,
      pending: pendingRes.count ?? 0,
      in_progress: inProgressRes.count ?? 0,
      completed: completedRes.count ?? 0,
      cancelled: cancelledRes.count ?? 0,
      disputed: disputedRes.count ?? 0,
    });

    let query = supabase
      .from("bookings")
      .select("id, status, booking_type, description, address, commune, urgency_level, created_at, scheduled_at, client_id, artisan_id")
      .order("created_at", { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (filterStatus !== "all") {
      query = query.eq("status", filterStatus);
    }

    const { data } = await query;
    setBookings((data ?? []) as BookingRow[]);
    setIsLoading(false);
  };

  const filtered = bookings.filter(b =>
    search === "" ||
    b.description?.toLowerCase().includes(search.toLowerCase()) ||
    b.commune?.toLowerCase().includes(search.toLowerCase()) ||
    b.id.includes(search)
  );

  return (
    <AdminLayout
      title="Réservations & Interventions"
      breadcrumbs={[{ label: "Réservations" }]}
    >
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        {[
          { label: "Total", value: stats.total, color: "text-gray-800" },
          { label: "En attente", value: stats.pending, color: "text-yellow-600" },
          { label: "En cours", value: stats.in_progress, color: "text-orange-600" },
          { label: "Terminées", value: stats.completed, color: "text-blue-600" },
          { label: "Annulées", value: stats.cancelled, color: "text-gray-500" },
          { label: "Litiges", value: stats.disputed, color: "text-red-600" },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-xs text-gray-500 mb-1">{s.label}</p>
            <p className={`text-2xl font-bold ${s.color}`}>{s.value.toLocaleString("fr-FR")}</p>
          </div>
        ))}
      </div>

      {/* Filtres */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 flex flex-wrap gap-3 items-center">
        <input
          type="text"
          placeholder="Rechercher par description, commune, ID…"
          className="flex-1 min-w-48 border border-gray-300 rounded-lg px-3 py-2 text-sm"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
          value={filterStatus}
          onChange={e => { setFilterStatus(e.target.value); setPage(0); }}
        >
          <option value="all">Tous les statuts</option>
          {Object.entries(STATUS_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {isLoading ? (
        <LoadingSpinner label="Chargement des réservations…" />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">ID</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Description</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Commune</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Statut</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Urgence</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Créée</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-gray-400">
                      Aucune réservation trouvée.
                    </td>
                  </tr>
                )}
                {filtered.map(b => (
                  <tr key={b.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-xs text-gray-400 font-mono">{b.id.slice(0, 8)}…</td>
                    <td className="px-4 py-3 text-xs text-gray-600">{b.booking_type}</td>
                    <td className="px-4 py-3 text-sm text-gray-800 max-w-48 truncate">{b.description}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{b.commune || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLOR[b.status] ?? "bg-gray-100 text-gray-600"}`}>
                        {STATUS_LABEL[b.status] ?? b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {b.urgency_level === "very_urgent" ? "⚡⚡ Très urgent" : b.urgency_level === "urgent" ? "⚡ Urgent" : "Normal"}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{formatDate(b.created_at)}</td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/bookings/${b.id}`}
                        className="text-orange-600 hover:text-orange-800 font-medium text-xs"
                      >
                        Voir →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-gray-100 flex justify-between items-center">
            <span className="text-xs text-gray-500">
              Page {page + 1} · {filtered.length} résultat(s)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage(p => p - 1)}
                className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
              >
                ← Préc.
              </button>
              <button
                disabled={filtered.length < PAGE_SIZE}
                onClick={() => setPage(p => p + 1)}
                className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50"
              >
                Suiv. →
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
