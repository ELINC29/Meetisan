// LOT 16 — Fiche 360° d'une réservation / intervention
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/lib/supabase";

interface BookingDetail {
  id: string;
  status: string;
  booking_type: string;
  description: string;
  address: string | null;
  commune: string | null;
  quartier_intervention: string | null;
  urgency_level: string | null;
  created_at: string;
  scheduled_at: string | null;
  accepted_at: string | null;
  completed_at: string | null;
  client_id: string;
  artisan_id: string | null;
  cancellation_reason: string | null;
  notes: string | null;
}

interface StatusHistoryEntry {
  id: string;
  from_status: string | null;
  to_status: string;
  changed_by: string;
  reason: string | null;
  created_at: string;
}

interface QuoteSummary {
  id: string;
  reference: string;
  status: string;
  total_amount_fcfa: number;
  version: number;
  created_at: string;
}

interface InterventionSummary {
  id: string;
  status: string;
  scheduled_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  start_confirmed_by_artisan: boolean;
  start_confirmed_by_client: boolean;
  end_confirmed_by_artisan: boolean;
  end_confirmed_by_client: boolean;
  photo_count?: number;
}

interface PaymentSummary {
  id: string;
  amount_fcfa: number;
  payment_method: string;
  status: string;
  declared_role: string;
  declared_at: string;
}

const STATUS_LABEL: Record<string, string> = {
  draft: "Brouillon", pending: "En attente", accepted: "Acceptée",
  rejected: "Refusée", quote_pending: "Devis demandé", quote_sent: "Devis envoyé",
  quote_accepted: "Devis accepté", scheduled: "Planifiée",
  on_the_way: "En route", arrived: "Sur place", in_progress: "En cours",
  completion_pending: "Clôture en attente", completed: "Terminée",
  cancelled: "Annulée", disputed: "Litige", closed: "Clôturée",
};

function formatDate(val?: string | null) {
  if (!val) return "—";
  return new Date(val).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

function formatCfa(v: number) {
  return v.toLocaleString("fr-FR") + " FCFA";
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2 py-2 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500 w-44 shrink-0">{label}</span>
      <span className="text-sm font-medium text-gray-800">{value}</span>
    </div>
  );
}

export function InterventionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [quotes, setQuotes] = useState<QuoteSummary[]>([]);
  const [intervention, setIntervention] = useState<InterventionSummary | null>(null);
  const [payments, setPayments] = useState<PaymentSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetchAll(id);
  }, [id]);

  const fetchAll = async (bookingId: string) => {
    setIsLoading(true);
    const [bRes, hRes, qRes, iRes, pRes] = await Promise.all([
      supabase.from("bookings").select("*").eq("id", bookingId).maybeSingle(),
      supabase.from("booking_status_history").select("*").eq("booking_id", bookingId).order("created_at"),
      supabase.from("quotes").select("id, reference, status, total_amount_fcfa, version, created_at").eq("booking_id", bookingId).order("version", { ascending: false }),
      supabase.from("interventions").select("id, status, scheduled_at, started_at, ended_at, start_confirmed_by_artisan, start_confirmed_by_client, end_confirmed_by_artisan, end_confirmed_by_client").eq("booking_id", bookingId).maybeSingle(),
      supabase.from("payment_declarations").select("id, amount_fcfa, payment_method, status, declared_role, declared_at").eq("booking_id", bookingId).order("declared_at"),
    ]);

    setBooking(bRes.data as BookingDetail | null);
    setHistory((hRes.data ?? []) as StatusHistoryEntry[]);
    setQuotes((qRes.data ?? []) as QuoteSummary[]);
    setPayments((pRes.data ?? []) as PaymentSummary[]);

    if (iRes.data) {
      const intv = iRes.data as InterventionSummary;
      // Count photos
      const photoRes = await supabase
        .from("intervention_photos")
        .select("*", { count: "exact", head: true })
        .eq("intervention_id", intv.id);
      intv.photo_count = photoRes.count ?? 0;
      setIntervention(intv);
    }

    setIsLoading(false);
  };

  if (isLoading) {
    return (
      <AdminLayout title="Détail réservation" breadcrumbs={[{ label: "Réservations", path: "/bookings" }, { label: "Détail" }]}>
        <LoadingSpinner label="Chargement…" />
      </AdminLayout>
    );
  }

  if (!booking) {
    return (
      <AdminLayout title="Réservation introuvable" breadcrumbs={[{ label: "Réservations", path: "/bookings" }]}>
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-gray-400">
          Réservation non trouvée.
          <div className="mt-4"><Link to="/bookings" className="text-orange-600 hover:underline">← Retour</Link></div>
        </div>
      </AdminLayout>
    );
  }

  const acceptedQuote = quotes.find(q => q.status === "accepted");
  const totalDeclared = payments.reduce((sum, p) => sum + p.amount_fcfa, 0);
  const confirmedPayments = payments.filter(p => p.status === "confirmed");

  return (
    <AdminLayout
      title={`Réservation ${booking.id.slice(0, 8)}…`}
      breadcrumbs={[{ label: "Réservations", path: "/bookings" }, { label: "Détail" }]}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Colonne principale */}
        <div className="lg:col-span-2 space-y-6">

          {/* Informations générales */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-bold text-gray-800 mb-4">Informations générales</h2>
            <InfoRow label="ID" value={booking.id} />
            <InfoRow label="Statut" value={STATUS_LABEL[booking.status] ?? booking.status} />
            <InfoRow label="Type" value={booking.booking_type} />
            <InfoRow label="Urgence" value={booking.urgency_level ?? "normal"} />
            <InfoRow label="Description" value={booking.description} />
            <InfoRow label="Commune" value={booking.commune ?? "—"} />
            <InfoRow label="Quartier" value={booking.quartier_intervention ?? "—"} />
            <InfoRow label="Adresse" value={booking.address ?? "—"} />
            <InfoRow label="Créée le" value={formatDate(booking.created_at)} />
            {booking.accepted_at && <InfoRow label="Acceptée le" value={formatDate(booking.accepted_at)} />}
            {booking.scheduled_at && <InfoRow label="Planifiée le" value={formatDate(booking.scheduled_at)} />}
            {booking.completed_at && <InfoRow label="Terminée le" value={formatDate(booking.completed_at)} />}
            {booking.cancellation_reason && <InfoRow label="Motif annulation" value={booking.cancellation_reason} />}
            {booking.notes && <InfoRow label="Notes" value={booking.notes} />}
          </div>

          {/* Intervention */}
          {intervention && (
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="text-base font-bold text-gray-800 mb-4">Intervention</h2>
              <InfoRow label="Statut" value={intervention.status} />
              {intervention.scheduled_at && <InfoRow label="Planifiée" value={formatDate(intervention.scheduled_at)} />}
              {intervention.started_at && <InfoRow label="Démarrage" value={formatDate(intervention.started_at)} />}
              {intervention.ended_at && <InfoRow label="Fin" value={formatDate(intervention.ended_at)} />}

              <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-xs font-semibold text-gray-600 mb-2">Codes de confirmation</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <span className={intervention.start_confirmed_by_artisan ? "text-green-600 font-semibold" : "text-gray-400"}>
                    {intervention.start_confirmed_by_artisan ? "✅" : "⬜"} Artisan (départ)
                  </span>
                  <span className={intervention.start_confirmed_by_client ? "text-green-600 font-semibold" : "text-gray-400"}>
                    {intervention.start_confirmed_by_client ? "✅" : "⬜"} Client (départ)
                  </span>
                  <span className={intervention.end_confirmed_by_artisan ? "text-green-600 font-semibold" : "text-gray-400"}>
                    {intervention.end_confirmed_by_artisan ? "✅" : "⬜"} Artisan (fin)
                  </span>
                  <span className={intervention.end_confirmed_by_client ? "text-green-600 font-semibold" : "text-gray-400"}>
                    {intervention.end_confirmed_by_client ? "✅" : "⬜"} Client (fin)
                  </span>
                </div>
              </div>

              <div className="mt-3 text-xs text-gray-500">
                📸 {intervention.photo_count ?? 0} photo(s) stockée(s) (accès privé)
              </div>
            </div>
          )}

          {/* Historique des statuts */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-bold text-gray-800 mb-4">Historique ({history.length} transitions)</h2>
            {history.length === 0 ? (
              <p className="text-sm text-gray-400">Aucun historique enregistré.</p>
            ) : (
              <ol className="relative border-l border-gray-200 ml-3 space-y-4">
                {history.map((h) => (
                  <li key={h.id} className="ml-4">
                    <div className="absolute -left-1.5 w-3 h-3 rounded-full bg-orange-400 border-2 border-white" />
                    <p className="text-sm font-medium text-gray-800">
                      {h.from_status ? `${STATUS_LABEL[h.from_status] ?? h.from_status} → ` : ""}{STATUS_LABEL[h.to_status] ?? h.to_status}
                    </p>
                    <p className="text-xs text-gray-500">{formatDate(h.created_at)}</p>
                    {h.reason && <p className="text-xs text-gray-400 italic mt-0.5">Motif : {h.reason}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Colonne latérale */}
        <div className="space-y-6">

          {/* Devis */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-bold text-gray-800 mb-4">Devis ({quotes.length})</h2>
            {quotes.length === 0 ? (
              <p className="text-sm text-gray-400">Aucun devis.</p>
            ) : (
              <div className="space-y-3">
                {acceptedQuote && (
                  <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                    <p className="text-xs font-bold text-green-700">✅ Devis accepté</p>
                    <p className="text-sm font-bold text-green-900 mt-1">{formatCfa(acceptedQuote.total_amount_fcfa)}</p>
                    <p className="text-xs text-green-600">{acceptedQuote.reference}</p>
                  </div>
                )}
                {quotes.filter(q => q.status !== "accepted").map(q => (
                  <div key={q.id} className="flex justify-between items-center py-2 border-b border-gray-100">
                    <div>
                      <p className="text-xs font-medium text-gray-700">{q.reference} · v{q.version}</p>
                      <p className="text-xs text-gray-500">{q.status}</p>
                    </div>
                    <span className="text-sm font-bold text-gray-800">{formatCfa(q.total_amount_fcfa)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Paiements déclarés */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-bold text-gray-800 mb-1">Règlements déclarés</h2>
            <p className="text-xs text-yellow-600 bg-yellow-50 rounded px-2 py-1 mb-3">
              ⚠️ Déclarés par les parties — non vérifiés par MEETISAN
            </p>
            {payments.length === 0 ? (
              <p className="text-sm text-gray-400">Aucun règlement.</p>
            ) : (
              <>
                <div className="space-y-2">
                  {payments.map(p => (
                    <div key={p.id} className="flex justify-between items-center py-2 border-b border-gray-100">
                      <div>
                        <p className="text-xs font-medium text-gray-700">{p.payment_method}</p>
                        <p className="text-xs text-gray-500">{p.declared_role} · {p.status}</p>
                      </div>
                      <span className="text-sm font-bold text-gray-800">{formatCfa(p.amount_fcfa)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 pt-2 border-t border-gray-200">
                  <div className="flex justify-between text-sm font-bold">
                    <span>Total déclaré</span>
                    <span className="text-orange-600">{formatCfa(totalDeclared)}</span>
                  </div>
                  {confirmedPayments.length > 0 && (
                    <p className="text-xs text-green-600 mt-1">
                      ✅ {confirmedPayments.length} confirmé(s) : {formatCfa(confirmedPayments.reduce((s, p) => s + p.amount_fcfa, 0))}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Liens rapides */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-bold text-gray-800 mb-3">Liens rapides</h2>
            <div className="space-y-2">
              <a
                href={`/clients/${booking.client_id}`}
                className="block text-sm text-orange-600 hover:text-orange-800 font-medium"
              >
                👤 Voir le client
              </a>
              {booking.artisan_id && (
                <a
                  href={`/artisans/${booking.artisan_id}`}
                  className="block text-sm text-orange-600 hover:text-orange-800 font-medium"
                >
                  👷 Voir l'artisan
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
