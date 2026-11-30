import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/lib/supabase";

interface StatRow {
  label: string;
  value: number | null;
  unit?: string;
  available: boolean;
}

export function StatisticsPage() {
  const [stats, setStats] = useState<StatRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      setIsLoading(true);

      const [clientsRes, artisansRes, verifiedRes, pendingRes, reportsRes, disputesRes, ticketsRes] =
        await Promise.all([
          supabase.from("profiles").select("*", { count: "exact", head: true }),
          supabase.from("artisans").select("*", { count: "exact", head: true }),
          supabase.from("artisans").select("*", { count: "exact", head: true }).eq("is_verified", true),
          supabase.from("artisans").select("*", { count: "exact", head: true }).in("verification_status", ["pending", "under_review"]),
          supabase.from("reports").select("*", { count: "exact", head: true }),
          supabase.from("disputes").select("*", { count: "exact", head: true }),
          supabase.from("support_tickets").select("*", { count: "exact", head: true }),
        ]);

      const resolvedReports = await supabase
        .from("reports")
        .select("*", { count: "exact", head: true })
        .eq("status", "resolved");

      const resolvedDisputes = await supabase
        .from("disputes")
        .select("*", { count: "exact", head: true })
        .eq("status", "resolved");

      const certRate =
        artisansRes.count && verifiedRes.count
          ? Math.round((verifiedRes.count / artisansRes.count) * 100)
          : null;

      const reportResRate =
        reportsRes.count && resolvedReports.count
          ? Math.round((resolvedReports.count / reportsRes.count) * 100)
          : null;

      setStats([
        { label: "Total clients", value: clientsRes.count, available: true },
        { label: "Total artisans", value: artisansRes.count, available: true },
        { label: "Artisans vérifiés", value: verifiedRes.count, available: true },
        { label: "Taux de certification", value: certRate, unit: "%", available: certRate !== null },
        { label: "Dossiers en attente", value: pendingRes.count, available: true },
        { label: "Total signalements", value: reportsRes.count, available: true },
        { label: "Signalements résolus", value: resolvedReports.count, available: true },
        { label: "Taux résolution signalements", value: reportResRate, unit: "%", available: reportResRate !== null },
        { label: "Total litiges", value: disputesRes.count, available: true },
        { label: "Litiges résolus", value: resolvedDisputes.count, available: true },
        { label: "Tickets support", value: ticketsRes.count, available: true },
        { label: "Inscriptions par période", value: null, available: false },
        { label: "Réservations totales", value: null, available: false },
        { label: "Chiffre d'affaires", value: null, available: false },
      ]);

      setIsLoading(false);
    };

    fetchStats();
  }, []);

  const exportCSV = () => {
    const rows = stats.map((s) => [s.label, s.available ? (s.value ?? 0).toString() + (s.unit ?? "") : "N/D"]);
    const csv = [["Indicateur", "Valeur"], ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `statistiques_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout title="Statistiques et rapports" breadcrumbs={[{ label: "Statistiques" }]}>
      <div className="flex justify-end mb-6">
        <button
          onClick={exportCSV}
          className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          ⬇️ Exporter CSV
        </button>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Calcul des statistiques…" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className={`bg-white rounded-xl border p-5 ${
                !s.available ? "border-gray-100 opacity-60" : "border-gray-200"
              }`}
            >
              <p className="text-sm text-gray-600 mb-2">{s.label}</p>
              {s.available && s.value !== null ? (
                <p className="text-3xl font-bold text-orange-600">
                  {s.value.toLocaleString("fr-FR")}
                  {s.unit && <span className="text-lg ml-1">{s.unit}</span>}
                </p>
              ) : (
                <div>
                  <p className="text-2xl font-bold text-gray-300">—</p>
                  <p className="text-xs text-gray-400 mt-1">Non disponible</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
