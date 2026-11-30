import { useEffect, useState, useCallback } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { VerificationBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Pagination } from "@/components/ui/Pagination";
import { supabase } from "@/lib/supabase";
import { logAuditEvent } from "@/lib/audit";
import { createAdminNotification } from "@/lib/notifications";
import { useAdminContext } from "@/contexts/AdminContext";
import { usePermission } from "@/hooks/usePermission";
import type { VerificationStatus, CertificationAction } from "@/types/admin";

interface DossierRow {
  id: string;
  full_name: string;
  phone: string | null;
  specialty: string | null;
  verification_status: VerificationStatus;
  created_at: string;
  id_card_url: string | null;
  selfie_url: string | null;
}

const PAGE_SIZE = 15;

// Transitions autorisées par état actuel
const ALLOWED_ACTIONS: Record<VerificationStatus, CertificationAction[]> = {
  none: [],
  pending: ["assign_to_me", "approve", "reject", "request_correction"],
  under_review: ["approve", "reject", "request_correction"],
  correction_required: ["approve", "reject"],
  approved: ["revoke"],
  rejected: [],
  revoked: [],
};

const ACTION_LABELS: Record<CertificationAction, string> = {
  assign_to_me: "Prendre en charge",
  approve: "Approuver",
  reject: "Refuser",
  request_correction: "Demander correction",
  revoke: "Révoquer",
};

const ACTION_VARIANTS: Record<CertificationAction, "primary" | "secondary" | "danger"> = {
  assign_to_me: "secondary",
  approve: "primary",
  reject: "danger",
  request_correction: "secondary",
  revoke: "danger",
};

// Transition vers le nouveau statut
function getNewStatus(action: CertificationAction): VerificationStatus | null {
  const map: Partial<Record<CertificationAction, VerificationStatus>> = {
    approve: "approved",
    reject: "rejected",
    request_correction: "correction_required",
    revoke: "revoked",
    assign_to_me: "under_review",
  };
  return map[action] ?? null;
}

export function CertificationPage() {
  const { adminUser } = useAdminContext();
  const canVerify = usePermission("artisans.verify");
  const canReadDocs = usePermission("documents.read");

  const [dossiers, setDossiers] = useState<DossierRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | "queue">("queue");
  const [isLoading, setIsLoading] = useState(true);

  // Modal action
  const [selectedDossier, setSelectedDossier] = useState<DossierRow | null>(null);
  const [action, setAction] = useState<CertificationAction | null>(null);
  const [reason, setReason] = useState("");
  const [correctionNote, setCorrectionNote] = useState("");
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Documents signés
  const [idCardUrl, setIdCardUrl] = useState<string | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | null>(null);

  const fetchDossiers = useCallback(async () => {
    setIsLoading(true);

    let query = supabase
      .from("artisans")
      .select("id, full_name, phone, specialty, verification_status, created_at, id_card_url, selfie_url", {
        count: "exact",
      });

    if (statusFilter === "queue") {
      query = query.in("verification_status", ["pending", "under_review", "correction_required"]);
    } else {
      query = query.eq("verification_status", statusFilter);
    }

    const { data, count, error } = await query
      .order("created_at", { ascending: true })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (!error) {
      setDossiers((data ?? []) as DossierRow[]);
      setTotal(count ?? 0);
    }
    setIsLoading(false);
  }, [statusFilter, page]);

  useEffect(() => { fetchDossiers(); }, [fetchDossiers]);
  useEffect(() => { setPage(1); }, [statusFilter]);

  const openAction = async (dossier: DossierRow, act: CertificationAction) => {
    setSelectedDossier(dossier);
    setAction(act);
    setReason("");
    setCorrectionNote("");
    setActionError(null);
    setIdCardUrl(null);
    setSelfieUrl(null);

    // Charger les URLs signées si accès aux docs
    if (canReadDocs) {
      if (dossier.id_card_url) {
        const { data } = await supabase.storage.from("meetisan-docs").createSignedUrl(dossier.id_card_url, 300);
        setIdCardUrl(data?.signedUrl ?? null);
      }
      if (dossier.selfie_url) {
        const { data } = await supabase.storage.from("meetisan-docs").createSignedUrl(dossier.selfie_url, 300);
        setSelfieUrl(data?.signedUrl ?? null);
      }

      await logAuditEvent({
        action: "document.viewed",
        resourceType: "artisan_document",
        resourceId: dossier.id,
        metadata: { context: "certification_review" },
      });
    }
  };

  const handleAction = async () => {
    if (!selectedDossier || !action || !adminUser) return;

    const requiresReason = ["reject", "revoke", "request_correction"].includes(action);
    if (requiresReason && !reason.trim()) {
      setActionError("Le motif est obligatoire pour cette action.");
      return;
    }

    const newStatus = getNewStatus(action);
    if (!newStatus) return;

    setIsActing(true);

    const updatePayload: Record<string, unknown> = {
      verification_status: newStatus,
    };

    if (newStatus === "approved") {
      updatePayload.is_verified = true;
    } else if (newStatus === "revoked" || newStatus === "rejected") {
      updatePayload.is_verified = false;
    }

    if (action === "request_correction" && correctionNote) {
      updatePayload.correction_note = correctionNote;
    }

    const { error } = await supabase
      .from("artisans")
      .update(updatePayload)
      .eq("id", selectedDossier.id);

    if (error) {
      setActionError(error.message);
      setIsActing(false);
      return;
    }

    // Journaliser
    const auditActionMap: Record<CertificationAction, string> = {
      approve: "artisan.certified",
      reject: "artisan.rejected",
      revoke: "artisan.revoked",
      request_correction: "artisan.correction_requested",
      assign_to_me: "artisan.correction_requested",
    };

    await logAuditEvent({
      action: auditActionMap[action] as Parameters<typeof logAuditEvent>[0]["action"],
      resourceType: "artisan",
      resourceId: selectedDossier.id,
      reason: reason || undefined,
      metadata: { artisan_name: selectedDossier.full_name, new_status: newStatus },
    });

    // Notifier l'artisan (via table notifications admin pour l'instant)
    if (action === "approve") {
      await createAdminNotification({
        type: "new_certification",
        title: "Artisan certifié",
        body: `${selectedDossier.full_name} a été approuvé.`,
        link: `/artisans/${selectedDossier.id}`,
        targetRole: "admin_ops",
      });
    }

    setSelectedDossier(null);
    setAction(null);
    await fetchDossiers();
    setIsActing(false);
  };

  const STATUS_TABS: { value: VerificationStatus | "queue"; label: string }[] = [
    { value: "queue", label: "File d'attente" },
    { value: "pending", label: "En attente" },
    { value: "under_review", label: "En cours" },
    { value: "correction_required", label: "Correction" },
    { value: "approved", label: "Approuvés" },
    { value: "rejected", label: "Refusés" },
    { value: "revoked", label: "Révoqués" },
  ];

  return (
    <AdminLayout title="Centre de certification" breadcrumbs={[{ label: "Certification" }]}>
      {/* Onglets statut */}
      <div className="flex overflow-x-auto gap-2 mb-6">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setStatusFilter(tab.value)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              statusFilter === tab.value
                ? "bg-orange-600 text-white"
                : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {isLoading ? (
          <LoadingSpinner label="Chargement des dossiers…" />
        ) : dossiers.length === 0 ? (
          <EmptyState
            icon="🪪"
            title="Aucun dossier"
            description="La file d'attente est vide."
          />
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Artisan</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Spécialité</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Statut</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Soumis le</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-700">Documents</th>
                  {canVerify && <th className="px-4 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dossiers.map((d) => {
                  const actions = canVerify ? ALLOWED_ACTIONS[d.verification_status] : [];
                  return (
                    <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-gray-900">{d.full_name}</td>
                      <td className="px-4 py-3 text-gray-600">{d.specialty ?? "—"}</td>
                      <td className="px-4 py-3"><VerificationBadge status={d.verification_status} /></td>
                      <td className="px-4 py-3 text-gray-600 text-xs">
                        {new Date(d.created_at).toLocaleDateString("fr-FR")}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">
                        {d.id_card_url ? "✅ CNI" : "❌ CNI"} · {d.selfie_url ? "✅ Selfie" : "❌ Selfie"}
                      </td>
                      {canVerify && (
                        <td className="px-4 py-3">
                          <div className="flex gap-1 flex-wrap">
                            {actions.map((act) => (
                              <button
                                key={act}
                                onClick={() => openAction(d, act)}
                                className={`px-2 py-1 text-xs rounded font-medium transition-colors ${
                                  act === "approve" ? "bg-green-100 text-green-800 hover:bg-green-200" :
                                  act === "reject" || act === "revoke" ? "bg-red-100 text-red-800 hover:bg-red-200" :
                                  "bg-gray-100 text-gray-700 hover:bg-gray-200"
                                }`}
                              >
                                {ACTION_LABELS[act]}
                              </button>
                            ))}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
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

      {/* Modal action */}
      <Modal
        isOpen={!!(selectedDossier && action)}
        onClose={() => { setSelectedDossier(null); setAction(null); }}
        title={action ? ACTION_LABELS[action] : ""}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelectedDossier(null)}>Annuler</Button>
            <Button
              variant={action ? ACTION_VARIANTS[action] : "primary"}
              onClick={handleAction}
              isLoading={isActing}
            >
              Confirmer
            </Button>
          </>
        }
      >
        {selectedDossier && (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="font-semibold text-gray-900">{selectedDossier.full_name}</p>
              <p className="text-sm text-gray-600">{selectedDossier.specialty ?? "—"}</p>
              <VerificationBadge status={selectedDossier.verification_status} />
            </div>

            {/* Documents */}
            {canReadDocs && (idCardUrl || selfieUrl) && (
              <div className="grid grid-cols-2 gap-3">
                {idCardUrl && (
                  <div>
                    <p className="text-xs font-medium text-gray-700 mb-1">Carte d'identité</p>
                    <img src={idCardUrl} alt="CNI" className="rounded-lg w-full object-cover" />
                  </div>
                )}
                {selfieUrl && (
                  <div>
                    <p className="text-xs font-medium text-gray-700 mb-1">Selfie</p>
                    <img src={selfieUrl} alt="Selfie" className="rounded-lg w-full object-cover" />
                  </div>
                )}
                <p className="col-span-2 text-xs text-gray-400">⏱️ URLs signées — 5 min · Accès journalisé</p>
              </div>
            )}

            {/* Motif */}
            {["reject", "revoke", "request_correction"].includes(action ?? "") && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Motif *</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  placeholder="Motif de la décision…"
                />
              </div>
            )}

            {action === "request_correction" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Note de correction</label>
                <textarea
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                  placeholder="Instructions pour l'artisan…"
                />
              </div>
            )}

            {actionError && <p className="text-sm text-red-600">{actionError}</p>}
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
