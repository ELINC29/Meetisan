import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/lib/supabase";
import type { DashboardStats, DateFilter } from "@/types/admin";

const DATE_FILTERS: { value: DateFilter; label: string }[] = [
  { value: "today", label: "Aujourd'hui" },
  { value: "7d", label: "7 jours" },
  { value: "30d", label: "30 jours" },
  { value: "month", label: "Ce mois" },
  { value: "year", label: "Cette année" },
];

function StatCard({
  label,
  value,
  icon,
  color = "orange",
  unavailable = false,
}: {
  label: string;
  value: number | null;
  icon: string;
  color?: string;
  unavailable?: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-2xl">{icon}</span>
        {unavailable && (
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">N/D</span>
        )}
      </div>
      <div className={`text-3xl font-bold text-${color}-600 mb-1`}>
        {unavailable || value === null ? "—" : value.toLocaleString("fr-FR")}
      </div>
      <div className="text-sm text-gray-600">{label}</div>
    </div>
  );
}

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<DateFilter>("30d");

  useEffect(() => {
    const fetchStats = async () => {
      setIsLoading(true);

      const [clientsRes, artisansRes, pendingRes, suspendedRes, reportsRes, ticketsRes] =
        await Promise.all([
          supabase.from("profiles").select("*", { count: "exact", head: true }),
          supabase.from("artisans").select("*", { count: "exact", head: true }),
          supabase
            .from("artisans")
            .select("*", { count: "exact", head: true })
            .in("verification_status", ["pending", "under_review"]),
          supabase
            .from("artisans")
            .select("*", { count: "exact", head: true })
            .eq("is_suspended", true),
          supabase
            .from("reports")
            .select("*", { count: "exact", head: true })
            .eq("status", "open"),
          supabase
            .from("support_tickets")
            .select("*", { count: "exact", head: true })
            .eq("status", "open"),
        ]);

      const verifiedRes = await supabase
        .from("artisans")
        .select("*", { count: "exact", head: true })
        .eq("verification_status", "approved");

      setStats({
        total_clients: clientsRes.count,
        total_artisans: artisansRes.count,
        verified_artisans: verifiedRes.count,
        unverified_artisans:
          artisansRes.count !== null && verifiedRes.count !== null
            ? artisansRes.count - verifiedRes.count
            : null,
        pending_dossiers: pendingRes.count,
        suspended_accounts: suspendedRes.count,
        new_registrations: null,
        open_reports: reportsRes.count,
        open_disputes: null,
        open_tickets: ticketsRes.count,
      });

      setIsLoading(false);
    };

    fetchStats();
  }, [filter]);

  return (
    <AdminLayout title="Tableau de bord" breadcrumbs={[{ label: "Dashboard" }]}>
      {/* Filtres */}
      <div className="flex gap-2 mb-6">
        {DATE_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filter === f.value
                ? "bg-orange-600 text-white"
                : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingSpinner label="Chargement des statistiques…" />
      ) : (
        <>
          {/* Indicateurs principaux */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Clients" value={stats?.total_clients ?? null} icon="👥" color="blue" />
            <StatCard label="Artisans" value={stats?.total_artisans ?? null} icon="👷" color="orange" />
            <StatCard label="Artisans vérifiés" value={stats?.verified_artisans ?? null} icon="✅" color="green" />
            <StatCard label="Dossiers en attente" value={stats?.pending_dossiers ?? null} icon="🕐" color="yellow" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <StatCard label="Comptes suspendus" value={stats?.suspended_accounts ?? null} icon="🚫" color="red" />
            <StatCard label="Signalements ouverts" value={stats?.open_reports ?? null} icon="🚨" color="red" />
            <StatCard label="Tickets support" value={stats?.open_tickets ?? null} icon="🎧" color="blue" />
            <StatCard
              label="Nouvelles inscriptions"
              value={stats?.new_registrations ?? null}
              icon="✨"
              color="orange"
              unavailable={stats?.new_registrations === null}
            />
          </div>

          {/* Zone graphiques — préparé pour futures missions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-4">📈 Inscriptions</h3>
              <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
                Graphique disponible après migration analytics
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-4">🗺️ Répartition géographique</h3>
              <div className="flex items-center justify-center h-40 text-gray-400 text-sm">
                Données géographiques non encore disponibles
              </div>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
