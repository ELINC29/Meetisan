// LOT 14 — Admin : Gestion du référentiel géographique
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { supabase } from "@/lib/supabase";

interface CILocation {
  id: string;
  type: string;
  name: string;
  slug: string;
  parent_id: string | null;
  latitude: number | null;
  longitude: number | null;
  is_active: boolean;
  display_order: number;
}

const TYPE_LABELS: Record<string, string> = {
  pays: "Pays",
  district: "District",
  region: "Région",
  departement: "Département",
  ville: "Ville",
  commune: "Commune",
  quartier: "Quartier",
  localite: "Localité",
};

const TYPE_COLORS: Record<string, string> = {
  pays: "bg-purple-100 text-purple-800",
  district: "bg-blue-100 text-blue-800",
  ville: "bg-green-100 text-green-800",
  commune: "bg-orange-100 text-orange-800",
  quartier: "bg-yellow-100 text-yellow-800",
};

export function GeographyPage() {
  const [locations, setLocations] = useState<CILocation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      const { data } = await supabase
        .from("ci_locations")
        .select("*")
        .order("display_order", { ascending: true });
      setLocations((data ?? []) as CILocation[]);
      setIsLoading(false);
    }
    load();
  }, []);

  const filtered = locations.filter(l => {
    if (filterType !== "all" && l.type !== filterType) return false;
    if (search && !l.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const types = ["all", ...Array.from(new Set(locations.map(l => l.type)))];

  return (
    <AdminLayout title="Référentiel géographique">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Référentiel géographique</h1>
            <p className="text-sm text-gray-500 mt-1">
              {locations.length} lieux enregistrés en Côte d&apos;Ivoire
            </p>
          </div>
        </div>

        {/* Filtres */}
        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="text"
            placeholder="Rechercher un lieu…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
          <div className="flex flex-wrap gap-2">
            {types.map(t => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  filterType === t
                    ? "bg-orange-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {t === "all" ? "Tous" : (TYPE_LABELS[t] ?? t)}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <LoadingSpinner />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Aucun lieu trouvé"
            description="Modifiez vos filtres ou vérifiez la migration de données."
          />
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nom</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Parent</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Coordonnées</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Statut</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filtered.map(loc => (
                    <tr key={loc.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-xs text-gray-400 font-mono">{loc.id}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          TYPE_COLORS[loc.type] ?? "bg-gray-100 text-gray-600"
                        }`}>
                          {TYPE_LABELS[loc.type] ?? loc.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{loc.name}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{loc.parent_id ?? "—"}</td>
                      <td className="px-4 py-3 text-xs text-gray-400 font-mono">
                        {loc.latitude != null
                          ? `${loc.latitude.toFixed(4)}, ${loc.longitude?.toFixed(4)}`
                          : "—"
                        }
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          loc.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                        }`}>
                          {loc.is_active ? "Actif" : "Inactif"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
