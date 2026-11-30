// LOT 6 — Centre des demandes artisan (étendu Mission 008)
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, RefreshControl, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ErrorState from "../../src/components/ErrorState";
import { useAuth } from "../../src/hooks/useAuth";
import { getArtisanBookings, updateBookingStatus } from "../../src/lib/bookings";
import { BOOKING_STATUS_LABELS, BOOKING_TYPE_LABELS } from "../../src/types/booking";
import type { Booking, BookingStatus } from "../../src/types/booking";

const STATUS_COLOR: Record<string, string> = {
  pending: "#F59E0B", accepted: "#16a34a", rejected: "#dc2626",
  quote_pending: "#7c3aed", quote_sent: "#7c3aed", quote_accepted: "#0ea5e9",
  scheduled: "#0ea5e9", on_the_way: "#E85D1F", arrived: "#E85D1F",
  in_progress: "#E85D1F", completion_pending: "#F59E0B",
  completed: "#16a34a", cancelled: "#6B7280", disputed: "#dc2626", closed: "#6B7280",
};

type Section = { title: string; statuses: BookingStatus[] };
const SECTIONS: Section[] = [
  { title: "Nouvelles demandes",        statuses: ["pending"] },
  { title: "Devis à envoyer",           statuses: ["quote_pending"] },
  { title: "Devis envoyés",             statuses: ["quote_sent"] },
  { title: "Acceptées / Planifiées",    statuses: ["accepted", "quote_accepted", "scheduled"] },
  { title: "En cours",                  statuses: ["on_the_way", "arrived", "in_progress", "completion_pending"] },
  { title: "Terminées",                 statuses: ["completed", "closed"] },
  { title: "Annulées / Refusées",       statuses: ["cancelled", "rejected", "disputed"] },
];

function formatDate(val?: string | null) {
  if (!val) return "Non précisée";
  return new Date(val).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

export default function ArtisanMissionsPage() {
  const router = useRouter();
  const auth = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [artisanId, setArtisanId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const channelRef = useRef<any>(null);

  const loadBookings = async () => {
    if (!auth.user) { setBookings([]); setLoading(false); return; }
    try {
      const { supabase } = await import("../../src/lib/supabase");
      const { data: artisan } = await supabase
        .from("artisans").select("id").eq("user_id", auth.user.id).maybeSingle();
      if (!artisan?.id) { setBookings([]); return; }
      setArtisanId(artisan.id);

      const { bookings: b, error: e } = await getArtisanBookings(artisan.id, { limit: 100 });
      if (e) throw new Error(e);
      setBookings(b);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur de chargement");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const setup = async () => {
      await loadBookings();
      if (!auth.user || !mounted) return;
      const { supabase } = await import("../../src/lib/supabase");
      const { data: artisan } = await supabase
        .from("artisans").select("id").eq("user_id", auth.user.id).maybeSingle();
      if (!artisan?.id || !mounted) return;

      const ch = supabase
        .channel(`artisan-missions-${artisan.id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `artisan_id=eq.${artisan.id}` },
          () => { if (mounted) loadBookings(); })
        .subscribe();
      channelRef.current = ch;
    };
    setup();
    return () => {
      mounted = false;
      if (channelRef.current) {
        import("../../src/lib/supabase").then(({ supabase }) => supabase.removeChannel(channelRef.current));
      }
    };
  }, [auth.user]);

  const handleQuickAction = async (booking: Booking, newStatus: BookingStatus) => {
    setBusyId(booking.id);
    if (["cancelled", "rejected"].includes(newStatus)) {
      Alert.alert("Motif", "Indiquez la raison (facultatif) :", [
        { text: "Passer", onPress: () => doUpdate(booking.id, newStatus, "") },
        { text: "Annuler", style: "cancel", onPress: () => setBusyId(null) },
      ]);
      return;
    }
    await doUpdate(booking.id, newStatus);
  };

  const doUpdate = async (id: string, status: BookingStatus, reason?: string) => {
    const { error: e } = await updateBookingStatus(id, status, reason);
    if (e) Alert.alert("Erreur", e);
    else await loadBookings();
    setBusyId(null);
  };

  const sectioned = useMemo(() =>
    SECTIONS.map(sec => ({
      ...sec,
      items: bookings.filter(b => sec.statuses.includes(b.status as BookingStatus)),
    })).filter(sec => sec.items.length > 0),
    [bookings]
  );

  if (loading) return (
    <SafeAreaView style={s.safe}>
      <View style={s.center}><ActivityIndicator size="large" color="#E85D1F" /></View>
    </SafeAreaView>
  );

  if (error) return (
    <SafeAreaView style={s.safe}>
      <ErrorState message={error} onRetry={() => { setLoading(true); setError(null); loadBookings(); }} />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        contentContainerStyle={s.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBookings(); }} />}
      >
        <View style={s.headerRow}>
          <Text style={s.pageTitle}>Mes missions</Text>
          <Text style={s.countBadge}>{bookings.length}</Text>
        </View>

        {sectioned.length === 0 && (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>Aucune mission pour l'instant.</Text>
          </View>
        )}

        {sectioned.map(sec => (
          <View key={sec.title} style={s.section}>
            <Text style={s.sectionTitle}>{sec.title} ({sec.items.length})</Text>
            {sec.items.map(booking => renderBookingCard(booking, router, busyId, handleQuickAction))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function renderBookingCard(
  booking: Booking,
  router: ReturnType<typeof useRouter>,
  busyId: string | null,
  onAction: (b: Booking, s: BookingStatus) => void
) {
  const busy = busyId === booking.id;
  const color = STATUS_COLOR[booking.status] ?? "#6B7280";

  return (
    <TouchableOpacity
      key={booking.id}
      style={s.card}
      onPress={() => router.push(`/booking/${booking.id}` as any)}
      activeOpacity={0.85}
    >
      <View style={s.cardTop}>
        <View style={{ flex: 1 }}>
          <Text style={s.cardType}>{BOOKING_TYPE_LABELS[booking.booking_type] ?? booking.booking_type}</Text>
          {booking.urgency_level === "very_urgent" && <Text style={s.urgentBadge}>⚡ Très urgent</Text>}
          {booking.urgency_level === "urgent" && <Text style={s.urgentBadge}>⚡ Urgent</Text>}
        </View>
        <Text style={[s.statusDot, { color }]}>
          ● {BOOKING_STATUS_LABELS[booking.status as BookingStatus] ?? booking.status}
        </Text>
      </View>

      <Text style={s.desc} numberOfLines={2}>{booking.description}</Text>
      <Text style={s.meta}>📍 {booking.address || "—"}</Text>
      {booking.commune && <Text style={s.meta}>{booking.commune}{booking.quartier_intervention ? ` · ${booking.quartier_intervention}` : ""}</Text>}
      <Text style={s.meta}>📅 {formatDate(booking.created_at)}</Text>

      {booking.status === "pending" && (
        <View style={s.actions}>
          <TouchableOpacity
            style={s.rejectBtn} disabled={busy}
            onPress={() => onAction(booking, "rejected")}
          >
            <Text style={s.rejectBtnText}>{busy ? "..." : "Refuser"}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.acceptBtn} disabled={busy}
            onPress={() => onAction(booking, "accepted")}
          >
            <Text style={s.acceptBtnText}>{busy ? "..." : "Accepter"}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.quoteBtn} disabled={busy}
            onPress={() => router.push(`/quotes/${booking.id}` as any)}
          >
            <Text style={s.quoteBtnText}>Devis</Text>
          </TouchableOpacity>
        </View>
      )}

      {booking.status === "accepted" && (
        <View style={s.actions}>
          <TouchableOpacity
            style={s.quoteBtn} disabled={busy}
            onPress={() => router.push(`/quotes/${booking.id}` as any)}
          >
            <Text style={s.quoteBtnText}>Créer devis</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.acceptBtn} disabled={busy}
            onPress={() => router.push(`/interventions/${booking.id}` as any)}
          >
            <Text style={s.acceptBtnText}>Intervention →</Text>
          </TouchableOpacity>
        </View>
      )}

      {["on_the_way", "arrived", "in_progress", "completion_pending"].includes(booking.status) && (
        <TouchableOpacity
          style={[s.acceptBtn, { flex: 0 }]}
          onPress={() => router.push(`/interventions/${booking.id}` as any)}
        >
          <Text style={s.acceptBtnText}>Suivi →</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: 18, paddingBottom: 48 },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  pageTitle: { fontSize: 28, fontWeight: "900", color: "#1C1412", flex: 1 },
  countBadge: { backgroundColor: "#E85D1F", color: "white", fontSize: 13, fontWeight: "800", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  section: { marginBottom: 22 },
  sectionTitle: { fontSize: 17, fontWeight: "900", color: "#1C1412", marginBottom: 10 },
  emptyCard: { backgroundColor: "white", borderRadius: 20, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 20, alignItems: "center" },
  emptyText: { color: "#8F837D", fontSize: 14, fontWeight: "600" },
  card: { backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 16, marginBottom: 10 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },
  cardType: { fontSize: 12, color: "#8F837D", fontWeight: "700" },
  urgentBadge: { color: "#E85D1F", fontSize: 11, fontWeight: "800", marginTop: 2 },
  statusDot: { fontSize: 12, fontWeight: "800" },
  desc: { fontSize: 14, color: "#3A2E2A", lineHeight: 20, marginBottom: 6 },
  meta: { fontSize: 12, color: "#8F837D", marginBottom: 2 },
  actions: { flexDirection: "row", gap: 8, marginTop: 10 },
  rejectBtn: { flex: 1, borderRadius: 12, borderWidth: 1.5, borderColor: "#E7D8CF", paddingVertical: 10, alignItems: "center", backgroundColor: "#FFFDFC" },
  rejectBtnText: { color: "#6B7280", fontWeight: "800", fontSize: 13 },
  acceptBtn: { flex: 1, borderRadius: 12, backgroundColor: "#E85D1F", paddingVertical: 10, alignItems: "center" },
  acceptBtnText: { color: "white", fontWeight: "800", fontSize: 13 },
  quoteBtn: { flex: 1, borderRadius: 12, borderWidth: 1.5, borderColor: "#7c3aed", paddingVertical: 10, alignItems: "center" },
  quoteBtnText: { color: "#7c3aed", fontWeight: "800", fontSize: 13 },
});
