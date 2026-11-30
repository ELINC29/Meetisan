import { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { SearchInput } from "@/components/ui/SearchInput";
import { supabase } from "@/lib/supabase";
import type { Category } from "@/types/admin";

export function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState({ name: "", icon: "", display_order: 0 });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCategories = useCallback(async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from("categories")
      .select("id, name, icon, display_order, is_active")
      .order("display_order", { ascending: true });
    setCategories((data ?? []) as Category[]);
    setIsLoading(false);
  }, []);

  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  const filtered = categories.filter((c) =>
    !search || c.name.toLowerCase().includes(search.toLowerCase())
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", icon: "🔧", display_order: categories.length + 1 });
    setError(null);
    setShowModal(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({ name: cat.name, icon: cat.icon ?? "", display_order: cat.display_order });
    setError(null);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { setError("Le nom est requis."); return; }
    setIsSaving(true);

    if (editing) {
      await supabase.from("categories").update({
        name: form.name,
        icon: form.icon || null,
        display_order: form.display_order,
      }).eq("id", editing.id);
    } else {
      await supabase.from("categories").insert({
        name: form.name,
        icon: form.icon || null,
        display_order: form.display_order,
        is_active: true,
      });
    }

    setShowModal(false);
    await fetchCategories();
    setIsSaving(false);
  };

  const toggleActive = async (cat: Category) => {
    if (cat.is_active) {
      // Vérifier qu'aucun artisan n'utilise cette catégorie avant de désactiver
      const { count } = await supabase
        .from("artisans")
        .select("*", { count: "exact", head: true })
        .eq("specialty", cat.name)
        .eq("is_verified", true);

      if ((count ?? 0) > 0) {
        alert(`Impossible de désactiver : ${count} artisan(s) actif(s) dans cette catégorie.`);
        return;
      }
    }

    await supabase.from("categories").update({ is_active: !cat.is_active }).eq("id", cat.id);
    await fetchCategories();
  };

  return (
    <AdminLayout title="Métiers et catégories" breadcrumbs={[{ label: "Métiers" }]}>
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex-1">
          <SearchInput value={search} onChange={setSearch} placeholder="Rechercher un métier…" />
        </div>
        <Button onClick={openCreate}>+ Nouveau métier</Button>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Chargement des catégories…" />
      ) : filtered.length === 0 ? (
        <EmptyState icon="🔧" title="Aucune catégorie" action={{ label: "Créer une catégorie", onClick: openCreate }} />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Icône</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Nom</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Ordre</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Statut</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((cat) => (
                <tr key={cat.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-2xl">{cat.icon ?? "🔧"}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{cat.name}</td>
                  <td className="px-4 py-3 text-gray-600">{cat.display_order}</td>
                  <td className="px-4 py-3">
                    <Badge label={cat.is_active ? "Actif" : "Inactif"} variant={cat.is_active ? "success" : "neutral"} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => openEdit(cat)}
                        className="text-orange-600 hover:text-orange-800 text-xs font-medium"
                      >
                        Modifier
                      </button>
                      <button
                        onClick={() => toggleActive(cat)}
                        className={`text-xs font-medium ${cat.is_active ? "text-red-600 hover:text-red-800" : "text-green-600 hover:text-green-800"}`}
                      >
                        {cat.is_active ? "Désactiver" : "Activer"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? "Modifier la catégorie" : "Nouvelle catégorie"}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Annuler</Button>
            <Button onClick={handleSave} isLoading={isSaving}>Enregistrer</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nom *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder="Plomberie, Électricité…"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Icône (emoji)</label>
            <input
              type="text"
              value={form.icon}
              onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder="🔧"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Ordre d'affichage</label>
            <input
              type="number"
              value={form.display_order}
              onChange={(e) => setForm((f) => ({ ...f, display_order: parseInt(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </Modal>
    </AdminLayout>
  );
}
