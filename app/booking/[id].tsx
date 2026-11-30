// LOT 9 — Détail réservation + timeline d'intervention
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet,
  Text, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { getBookingById, getBookingStatusHistory, updateBookingStatus } from "../../src/lib/bookings";
import { canTransition, getAllowedTransitions, requiresReason, TRANSITION_LABELS } from "../../src/lib/stateMachine";
import { BOOKING_STATUS_LABELS, BOOKING_TYPE_LABELS, URGENCY_LABELS } from "../../src/types/booking";
import type { Booking, BookingStatus, BookingStatusHistoryEntry } from "../../src/types/booking";

function statusColor(status: BookingStatus): string {
  if (["completed", "closed"].includes(status)) return "#16a34a";
  if (["cancelled", "rejected", "disputed"].includes(status)) return "#dc2626";
  if (["in_progress", "arrived", "on_the_way"].includes(status)) return "#E85D1F";
  if (["quote_sent", "quote_accepted"].includes(status)) return "#7c3aed";
  return "#6B7280";
}

function formatDate(val?: string | null) {
  if (!val) return "—";
  return new Date(val).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

export default function BookingDetailPage() {
  const router = useRouter();
  const auth = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [history, setHistory] = useState<BookingStatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [userRole, setUserRole] = useState<"client" | "artisan" | null>(null);

  useEffect(() => { if (id) load(); }, [id]);

  const load = async () => {
    setLoading(true);
    const [bRes, hRes] = await Promise.all([
      getBookingById(id!),
      getBookingStatusHistory(id!),
    ]);
    if (bRes.booking) {
      setBooking(bRes.booking);
      // Déterminer le rôle
      if (auth.user) {
        if (bRes.booking.client_id === auth.user.id) {
          setUserRole("client");
        } else {
          const { supabase } = await import("../../src/lib/supabase");
          const { data } = await supabase
            .from("artisans").select("id").eq("user_id", auth.user.id).maybeSingle();
          if (data?.id === bRes.booking.artisan_id) setUserRole("artisan");
        }
      }
    }
    setHistory(hRes.history);
    setLoading(false);
  };

  const handleTransition = async (newStatus: BookingStatus) => {
    if (!booking || !userRole) return;
    const needsReason = requiresReason(booking.status, newStatus);
    if (needsReason) {
      Alert.prompt(
        "Motif requis",
        `Pourquoi "${BOOKING_STATUS_LABELS[newStatus]}" ?`,
        [
          { text: "Annuler", style: "cancel" },
          {
            text: "Confirmer",
            onPress: async (reason?: string) => {
              await doTransition(newStatus, reason ?? "");
            },
          },
        ],
        "plain-text"
      );
    } else {
      Alert.alert(
        "Confirmer",
        `Passer la réservation en "${BOOKING_STATUS_LABELS[newStatus]}" ?`,
        [
          { text: "Annuler", style: "cancel" },
          { text: "Confirmer", onPress: () => doTransition(newStatus) },
        ]
      );
    }
  };

  const doTransition = async (newStatus: BookingStatus, reason?: string) => {
    if (!booking) return;
    setUpdating(true);
    const { error } = await updateBookingStatus(booking.id, newStatus, reason);
    if (error) {
      Alert.alert("Erreur", error);
    } else {
      await load();
    }
    setUpdating(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <ActivityIndicator size="large" color="#E85D1F" />
        </View>
      </SafeAreaView>
    );
  }

  if (!booking) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <Text style={s.emptyText}>Réservation introuvable.</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={s.link}>← Retour</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const allowedTransitions = userRole
    ? getAllowedTransitions(booking.status, userRole)
    : [];

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
            <Text style={s.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>Réservation</Text>
        </View>

        {/* Statut + type */}
        <View style={s.statusCard}>
          <Text style={[s.statusBadge, { color: statusColor(booking.status) }]}>
            ● {BOOKING_STATUS_LABELS[booking.status] ?? booking.status}
          </Text>
          <Text style={s.typeBadge}>{BOOKING_TYPE_LABELS[booking.booking_type] ?? booking.booking_type}</Text>
          <Text style={s.urgencyBadge}>{URGENCY_LABELS[booking.urgency_level] ?? booking.urgency_level}</Text>
        </View>

        {/* Infos */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Détails</Text>
          <InfoRow label="Besoin" value={booking.description} />
          <InfoRow label="Adresse" value={booking.address} />
          {booking.commune && <InfoRow label="Commune" value={booking.commune} />}
          {booking.quartier_intervention && <InfoRow label="Quartier" value={booking.quartier_intervention} />}
          {booking.preferred_date && <InfoRow label="Date souhaitée" value={formatDate(booking.preferred_date)} />}
          {booking.preferred_time_slot && <InfoRow label="Créneau" value={booking.preferred_time_slot} />}
          {booking.budget_fcfa != null && <InfoRow label="Budget indicatif" value={`${booking.budget_fcfa.toLocaleString("fr-FR")} FCFA`} />}
          {booking.additional_notes && <InfoRow label="Notes" value={booking.additional_notes} />}
          <InfoRow label="Créée le" value={formatDate(booking.created_at)} />
          {booking.accepted_at && <InfoRow label="Acceptée le" value={formatDate(booking.accepted_at)} />}
          {booking.completed_at && <InfoRow label="Terminée le" value={formatDate(booking.completed_at)} />}
          {booking.cancellation_reason && <InfoRow label="Motif annulation" value={booking.cancellation_reason} />}
        </View>

        {/* Actions disponibles */}
        {allowedTransitions.length > 0 && !updating && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Actions</Text>
            <View style={s.actionsRow}>
              {allowedTransitions.map(ts => (
                <TouchableOpacity
                  key={ts}
                  style={[s.actionBtn, ["cancelled", "rejected", "disputed"].includes(ts) && s.dangerBtn]}
                  onPress={() => handleTransition(ts)}
                >
                  <Text style={[s.actionBtnText, ["cancelled", "rejected", "disputed"].includes(ts) && s.dangerBtnText]}>
                    {TRANSITION_LABELS[ts] ?? BOOKING_STATUS_LABELS[ts] ?? ts}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {updating && (
          <View style={s.card}>
            <ActivityIndicator color="#E85D1F" />
            <Text style={[s.emptyText, { textAlign: "center", marginTop: 8 }]}>Mise à jour...</Text>
          </View>
        )}

        {/* Liens rapides */}
        <View style={s.quickLinks}>
          <TouchableOpacity style={s.quickLink} onPress={() => router.push(`/quotes/${booking.id}` as any)}>
            <Text style={s.quickLinkText}>📋 Devis</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.quickLink} onPress={() => router.push(`/interventions/${booking.id}` as any)}>
            <Text style={s.quickLinkText}>🔧 Intervention</Text>
          </TouchableOpacity>
        </View>

        {/* Timeline */}
        {history.length > 0 && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Historique</Text>
            {history.map((entry, idx) => (
              <View key={entry.id} style={s.timelineItem}>
                <View style={[s.dot, idx === history.length - 1 && s.dotActive]} />
                <View style={s.timelineContent}>
                  <Text style={s.timelineStatus}>
                    {entry.old_status
                      ? `${BOOKING_STATUS_LABELS[entry.old_status as BookingStatus] ?? entry.old_status} → `
                      : ""}
                    {BOOKING_STATUS_LABELS[entry.new_status as BookingStatus] ?? entry.new_status}
                  </Text>
                  <Text style={s.timelineMeta}>{entry.actor_role} · {formatDate(entry.created_at)}</Text>
                  {entry.reason && <Text style={s.timelineReason}>"{entry.reason}"</Text>}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={s.infoRow}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={s.infoValue}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: 18, paddingBottom: 48 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  backBtn: { width: 42, height: 42, borderRadius: 14, backgroundColor: "white", borderWidth: 1.5, borderColor: "#E7D8CF", alignItems: "center", justifyContent: "center", marginRight: 12 },
  backArrow: { fontSize: 18, color: "#1C1412", fontWeight: "800" },
  headerTitle: { fontSize: 22, fontWeight: "900", color: "#1C1412" },
  statusCard: { backgroundColor: "white", borderRadius: 20, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 16, marginBottom: 14, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statusBadge: { fontSize: 14, fontWeight: "800" },
  typeBadge: { fontSize: 12, color: "#6B7280", backgroundColor: "#F3EDE8", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, fontWeight: "700" },
  urgencyBadge: { fontSize: 12, color: "#6B7280", backgroundColor: "#FEF3C7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, fontWeight: "700" },
  card: { backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 18, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: "900", color: "#1C1412", marginBottom: 12 },
  infoRow: { flexDirection: "row", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F3EDE8" },
  infoLabel: { fontSize: 13, color: "#8F837D", fontWeight: "700", width: 120 },
  infoValue: { fontSize: 13, color: "#1C1412", fontWeight: "600", flex: 1 },
  actionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  actionBtn: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: "#E85D1F" },
  dangerBtn: { backgroundColor: "#fee2e2", borderWidth: 1.5, borderColor: "#fca5a5" },
  actionBtnText: { color: "white", fontWeight: "800", fontSize: 13 },
  dangerBtnText: { color: "#dc2626" },
  quickLinks: { flexDirection: "row", gap: 12, marginBottom: 14 },
  quickLink: { flex: 1, backgroundColor: "white", borderRadius: 16, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 14, alignItems: "center" },
  quickLinkText: { fontSize: 14, fontWeight: "800", color: "#1C1412" },
  timelineItem: { flexDirection: "row", alignItems: "flex-start", marginBottom: 14 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#E7D8CF", marginTop: 4, marginRight: 12, flexShrink: 0 },
  dotActive: { backgroundColor: "#E85D1F" },
  timelineContent: { flex: 1 },
  timelineStatus: { fontSize: 13, fontWeight: "800", color: "#1C1412" },
  timelineMeta: { fontSize: 11, color: "#8F837D", marginTop: 2 },
  timelineReason: { fontSize: 12, color: "#6F625C", fontStyle: "italic", marginTop: 2 },
  emptyText: { color: "#8F837D", fontSize: 14, fontWeight: "600" },
  link: { color: "#E85D1F", fontWeight: "700", marginTop: 12 },
});
