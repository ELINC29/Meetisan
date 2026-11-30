import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { VerificationBadge } from "@/components/ui/StatusBadge";
import { supabase } from "@/lib/supabase";
import { logAuditEvent } from "@/lib/audit";
import { usePermission } from "@/hooks/usePermission";
import type { Artisan } from "@/types/admin";

type Tab = "general" | "identity" | "pro" | "documents" | "certification" | "reports" | "history";

const TABS: { value: Tab; label: string; icon: string }[] = [
  { value: "general", label: "Vue générale", icon: "📋" },
  { value: "identity", label: "Identité", icon: "🪪" },
  { value: "pro", label: "Infos pro", icon: "💼" },
  { value: "documents", label: "Documents", icon: "📄" },
  { value: "certification", label: "Certification", icon: "✅" },
  { value: "reports", label: "Signalements", icon: "🚨" },
  { value: "history", label: "Historique", icon: "📅" },
];

export function ArtisanDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const canSuspend = usePermission("users.suspend");
  const canReactivate = usePermission("users.reactivate");
  const canReadDocs = usePermission("documents.read");

  const [artisan, setArtisan] = useState<Artisan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("general");
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [isActing, setIsActing] = useState(false);

  const fetchArtisan = async () => {
    if (!id) return;
    setIsLoading(true);
    const { data, error } = await supabase
      .from("artisans")
      .select("*")
      .eq("id", id)
      .single();

    if (!error && data) {
      // Récupérer l'email depuis auth
      setArtisan({ ...data, email: data.user_id } as Artisan);
    }
    setIsLoading(false);
  };

  useEffect(() => { fetchArtisan(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSuspend = async () => {
    if (!id || !suspendReason.trim()) return;
    setIsActing(true);
    const { error } = await supabase
      .from("artisans")
      .update({ is_suspended: true, suspension_reason: suspendReason })
      .eq("id", id);

    if (!error) {
      await logAuditEvent({
        action: "user.suspended",
        resourceType: "artisan",
        resourceId: id,
        reason: suspendReason,
      });
      setShowSuspendModal(false);
      await fetchArtisan();
    }
    setIsActing(false);
  };

  const handleReactivate = async () => {
    if (!id) return;
    setIsActing(true);
    await supabase.from("artisans").update({ is_suspended: false, suspension_reason: null }).eq("id", id);
    await logAuditEvent({ action: "user.reactivated", resourceType: "artisan", resourceId: id });
    await fetchArtisan();
    setIsActing(false);
  };

  if (isLoading) return <LoadingSpinner size="lg" label="Chargement du profil artisan…" />;
  if (!artisan) return <div className="p-8 text-gray-500">Artisan introuvable.</div>;

  return (
    <AdminLayout
      title={`Artisan — ${artisan.full_name}`}
      breadcrumbs={[{ label: "Artisans", path: "/artisans" }, { label: artisan.full_name }]}
    >
      {/* En-tête */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center text-2xl font-bold text-orange-700">
              {artisan.full_name.charAt(0)}
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{artisan.full_name}</h2>
              <p className="text-gray-500 text-sm">{artisan.specialty ?? "—"} · {artisan.location ?? "—"}</p>
              <div className="flex items-center gap-2 mt-2">
                <VerificationBadge status={artisan.verification_status} />
                {artisan.is_suspended && <Badge label="Suspendu" variant="danger" />}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {!artisan.is_suspended && canSuspend && (
              <Button size="sm" variant="danger" onClick={() => setShowSuspendModal(true)}>
                Suspendre
              </Button>
            )}
            {artisan.is_suspended && canReactivate && (
              <Button size="sm" onClick={handleReactivate} isLoading={isActing}>
                Réactiver
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Onglets */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="flex overflow-x-auto border-b border-gray-200">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.value
                  ? "border-orange-600 text-orange-600"
                  : "border-transparent text-gray-600 hover:text-gray-900"
              }`}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6">
          {activeTab === "general" && (
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><p className="text-gray-500 mb-0.5">Téléphone</p><p className="font-medium">{artisan.phone ?? "—"}</p></div>
              <div><p className="text-gray-500 mb-0.5">Note</p><p className="font-medium">{artisan.rating_avg ? `${artisan.rating_avg.toFixed(1)} ⭐` : "—"}</p></div>
              <div><p className="text-gray-500 mb-0.5">Missions</p><p className="font-medium">{artisan.jobs_count}</p></div>
              <div><p className="text-gray-500 mb-0.5">Plan</p><p className="font-medium">{artisan.plan ?? "Gratuit"}</p></div>
              <div className="col-span-2"><p className="text-gray-500 mb-0.5">ID</p><p className="font-mono text-xs text-gray-600 break-all">{artisan.id}</p></div>
            </div>
          )}

          {activeTab === "documents" && (
            <div>
              {!canReadDocs ? (
                <div className="text-center py-8 text-gray-500">
                  <div className="text-4xl mb-2">🔒</div>
                  <p>Accès aux documents non autorisé pour votre rôle.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <DocumentViewer label="Carte d'identité" path={artisan.id_card_url} artisanId={artisan.id} />
                  <DocumentViewer label="Selfie" path={artisan.selfie_url} artisanId={artisan.id} />
                </div>
              )}
            </div>
          )}

          {["identity", "pro", "certification", "reports", "history"].includes(activeTab) && (
            <p className="text-sm text-gray-400 italic text-center py-8">
              Section disponible après migration des données correspondantes.
            </p>
          )}
        </div>
      </div>

      <div className="mt-6">
        <Button variant="secondary" onClick={() => navigate("/artisans")}>← Retour</Button>
      </div>

      <Modal
        isOpen={showSuspendModal}
        onClose={() => { setShowSuspendModal(false); setSuspendReason(""); }}
        title="Suspendre l'artisan"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowSuspendModal(false)}>Annuler</Button>
            <Button variant="danger" onClick={handleSuspend} isLoading={isActing}>Confirmer</Button>
          </>
        }
      >
        <label className="block text-sm font-medium text-gray-700 mb-2">Motif *</label>
        <textarea
          value={suspendReason}
          onChange={(e) => setSuspendReason(e.target.value)}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
          placeholder="Motif de suspension…"
        />
      </Modal>
    </AdminLayout>
  );
}

function DocumentViewer({ label, path, artisanId }: { label: string; path: string | null; artisanId: string }) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [viewed, setViewed] = useState(false);

  const handleView = async () => {
    if (!path) return;
    setIsLoading(true);
    const { data } = await supabase.storage
      .from("meetisan-docs")
      .createSignedUrl(path, 300); // 5 min
    if (data?.signedUrl) {
      setSignedUrl(data.signedUrl);
      setViewed(true);
      await logAuditEvent({
        action: "document.viewed",
        resourceType: "artisan_document",
        resourceId: artisanId,
        metadata: { document_label: label },
      });
    }
    setIsLoading(false);
  };

  if (!path) {
    return (
      <div className="border border-gray-200 rounded-lg p-4">
        <p className="text-sm font-medium text-gray-700 mb-1">{label}</p>
        <p className="text-xs text-gray-400">Document non soumis</p>
      </div>
    );
  }

  return (
    <div className="border border-gray-200 rounded-lg p-4">
      <p className="text-sm font-medium text-gray-700 mb-3">{label}</p>
      {signedUrl ? (
        <img src={signedUrl} alt={label} className="max-w-xs rounded-lg shadow" />
      ) : (
        <Button size="sm" variant="secondary" onClick={handleView} isLoading={isLoading}>
          {viewed ? "Recharger" : "Consulter le document"}
        </Button>
      )}
      {viewed && (
        <p className="text-xs text-gray-400 mt-2">
          ⏱️ URL signée valide 5 minutes · Accès journalisé
        </p>
      )}
    </div>
  );
}
