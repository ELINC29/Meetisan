import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/lib/supabase";
import { logAuditEvent } from "@/lib/audit";
import { usePermission } from "@/hooks/usePermission";

interface ClientDetail {
  id: string;
  full_name: string | null;
  phone: string | null;
  created_at: string;
  is_suspended: boolean;
  suspension_reason: string | null;
}

export function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const canSuspend = usePermission("users.suspend");
  const canReactivate = usePermission("users.reactivate");

  const [client, setClient] = useState<ClientDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchClient = async () => {
    if (!id) return;
    setIsLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", id)
      .single();

    if (!error && data) setClient(data as ClientDetail);
    setIsLoading(false);
  };

  useEffect(() => { fetchClient(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSuspend = async () => {
    if (!id || !suspendReason.trim()) {
      setActionError("Le motif est obligatoire.");
      return;
    }
    setIsActing(true);
    const { error } = await supabase
      .from("profiles")
      .update({ is_suspended: true, suspension_reason: suspendReason })
      .eq("id", id);

    if (error) {
      setActionError(error.message);
    } else {
      await logAuditEvent({
        action: "user.suspended",
        resourceType: "client",
        resourceId: id,
        reason: suspendReason,
      });
      setShowSuspendModal(false);
      await fetchClient();
    }
    setIsActing(false);
  };

  const handleReactivate = async () => {
    if (!id) return;
    setIsActing(true);
    const { error } = await supabase
      .from("profiles")
      .update({ is_suspended: false, suspension_reason: null })
      .eq("id", id);

    if (!error) {
      await logAuditEvent({
        action: "user.reactivated",
        resourceType: "client",
        resourceId: id,
      });
      await fetchClient();
    }
    setIsActing(false);
  };

  if (isLoading) return <LoadingSpinner size="lg" label="Chargement du profil…" />;
  if (!client) return <div className="p-8 text-gray-500">Client introuvable.</div>;

  return (
    <AdminLayout
      title={`Client — ${client.full_name ?? id}`}
      breadcrumbs={[{ label: "Clients", path: "/clients" }, { label: client.full_name ?? "Détail" }]}
    >
      <div className="max-w-2xl">
        {/* Fiche client */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex items-start justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-orange-100 rounded-full flex items-center justify-center text-2xl font-bold text-orange-700">
                {(client.full_name ?? "?").charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">{client.full_name ?? "—"}</h2>
                <p className="text-sm text-gray-500">
                  Inscrit le {new Date(client.created_at).toLocaleDateString("fr-FR")}
                </p>
              </div>
            </div>
            <Badge
              label={client.is_suspended ? "Suspendu" : "Actif"}
              variant={client.is_suspended ? "danger" : "success"}
              size="md"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500 mb-0.5">Téléphone</p>
              <p className="font-medium text-gray-900">{client.phone ?? "—"}</p>
            </div>
            <div>
              <p className="text-gray-500 mb-0.5">ID utilisateur</p>
              <p className="font-mono text-xs text-gray-600 break-all">{client.id}</p>
            </div>
            {client.is_suspended && client.suspension_reason && (
              <div className="col-span-2">
                <p className="text-gray-500 mb-0.5">Motif de suspension</p>
                <p className="text-red-700 font-medium">{client.suspension_reason}</p>
              </div>
            )}
          </div>
        </div>

        {/* Sections futures */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h3 className="font-semibold text-gray-900 mb-4">📅 Historique des réservations</h3>
          <p className="text-sm text-gray-400 italic">
            Disponible après migration de la table bookings avec accès admin.
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => navigate("/clients")}>
            ← Retour
          </Button>
          {!client.is_suspended && canSuspend && (
            <Button variant="danger" onClick={() => setShowSuspendModal(true)}>
              Suspendre le compte
            </Button>
          )}
          {client.is_suspended && canReactivate && (
            <Button variant="primary" onClick={handleReactivate} isLoading={isActing}>
              Réactiver le compte
            </Button>
          )}
        </div>
      </div>

      {/* Modal suspension */}
      <Modal
        isOpen={showSuspendModal}
        onClose={() => { setShowSuspendModal(false); setSuspendReason(""); setActionError(null); }}
        title="Suspendre le compte"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowSuspendModal(false)}>Annuler</Button>
            <Button variant="danger" onClick={handleSuspend} isLoading={isActing}>Confirmer la suspension</Button>
          </>
        }
      >
        <p className="text-sm text-gray-600 mb-4">
          La suspension empêche l'utilisateur d'accéder à l'application. Un motif obligatoire est requis.
        </p>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Motif de suspension *
        </label>
        <textarea
          value={suspendReason}
          onChange={(e) => setSuspendReason(e.target.value)}
          rows={3}
          placeholder="Décrivez le motif de suspension…"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
        />
        {actionError && <p className="mt-2 text-sm text-red-600">{actionError}</p>}
      </Modal>
    </AdminLayout>
  );
}
