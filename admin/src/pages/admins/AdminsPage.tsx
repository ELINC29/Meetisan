import { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/lib/supabase";
import { logAuditEvent } from "@/lib/audit";
import { ROLE_LABELS } from "@/lib/rbac";
import type { AdminUser, AdminRole } from "@/types/admin";

const ROLES: AdminRole[] = [
  "super_admin", "admin_ops", "cert_agent", "mod_agent",
  "support_agent", "finance_manager", "analyst",
];

export function AdminsPage() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ email: "", full_name: "", role: "analyst" as AdminRole });
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const fetchAdmins = useCallback(async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from("admin_roles")
      .select("*")
      .order("created_at", { ascending: false });
    setAdmins((data ?? []) as AdminUser[]);
    setIsLoading(false);
  }, []);

  useEffect(() => { fetchAdmins(); }, [fetchAdmins]);

  const handleCreate = async () => {
    if (!createForm.email.trim() || !createForm.full_name.trim()) {
      setCreateError("Email et nom complet requis.");
      return;
    }
    setIsCreating(true);

    // Vérification : l'utilisateur doit d'abord exister dans auth.users (pas d'auto-inscription)
    // On insère uniquement dans admin_roles — l'utilisateur doit créer son compte séparément
    const { data: existing } = await supabase
      .from("admin_roles")
      .select("id")
      .eq("email", createForm.email)
      .single();

    if (existing) {
      setCreateError("Cet administrateur existe déjà.");
      setIsCreating(false);
      return;
    }

    // Note : user_id doit être récupéré via la console Supabase ou un Edge Function
    // On crée un placeholder en attendant la liaison manuelle
    const { error } = await supabase.from("admin_roles").insert({
      user_id: "00000000-0000-0000-0000-000000000000", // Placeholder — à lier manuellement
      email: createForm.email,
      full_name: createForm.full_name,
      role: createForm.role,
      permissions: [],
      is_active: false, // Inactif jusqu'à liaison manuelle
    });

    if (error) {
      setCreateError(error.message);
      setIsCreating(false);
      return;
    }

    await logAuditEvent({
      action: "admin.created",
      resourceType: "admin",
      resourceId: createForm.email,
      metadata: { role: createForm.role },
    });

    setShowCreateModal(false);
    setCreateForm({ email: "", full_name: "", role: "analyst" });
    await fetchAdmins();
    setIsCreating(false);
  };

  const toggleActive = async (admin: AdminUser) => {
    await supabase
      .from("admin_roles")
      .update({ is_active: !admin.is_active })
      .eq("id", admin.id);

    await logAuditEvent({
      action: admin.is_active ? "admin.deactivated" : "admin.permission_changed",
      resourceType: "admin",
      resourceId: admin.id,
    });

    await fetchAdmins();
  };

  return (
    <AdminLayout title="Administrateurs" breadcrumbs={[{ label: "Administrateurs" }]}>
      <div className="flex justify-end mb-6">
        <Button onClick={() => { setShowCreateModal(true); setCreateError(null); }}>
          + Ajouter un administrateur
        </Button>
      </div>

      {isLoading ? (
        <LoadingSpinner label="Chargement des administrateurs…" />
      ) : admins.length === 0 ? (
        <EmptyState icon="🛡️" title="Aucun administrateur" />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Administrateur</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Rôle</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Statut</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Dernière connexion</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {admins.map((a) => (
                <tr key={a.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{a.full_name ?? "—"}</p>
                    <p className="text-xs text-gray-500">{a.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge label={ROLE_LABELS[a.role]} variant="info" />
                  </td>
                  <td className="px-4 py-3">
                    <Badge label={a.is_active ? "Actif" : "Inactif"} variant={a.is_active ? "success" : "neutral"} />
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    {a.last_login_at ? new Date(a.last_login_at).toLocaleDateString("fr-FR") : "Jamais"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => toggleActive(a)}
                      className={`text-xs font-medium ${
                        a.is_active ? "text-red-600 hover:text-red-800" : "text-green-600 hover:text-green-800"
                      }`}
                    >
                      {a.is_active ? "Désactiver" : "Activer"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Ajouter un administrateur"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowCreateModal(false)}>Annuler</Button>
            <Button onClick={handleCreate} isLoading={isCreating}>Créer</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-xs text-yellow-800">
            ⚠️ L'administrateur doit d'abord créer son compte via l'interface habituelle. Renseignez son email ici pour le lier manuellement ensuite.
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input
              type="email"
              value={createForm.email}
              onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              placeholder="admin@meetisan.ci"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nom complet *</label>
            <input
              type="text"
              value={createForm.full_name}
              onChange={(e) => setCreateForm((f) => ({ ...f, full_name: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rôle</label>
            <select
              value={createForm.role}
              onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value as AdminRole }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {ROLES.filter((r) => r !== "super_admin").map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </div>
          {createError && <p className="text-sm text-red-600">{createError}</p>}
        </div>
      </Modal>
    </AdminLayout>
  );
}
