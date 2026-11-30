// LOT 3 — Espace demandes client (étendu Mission 008)
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, RefreshControl, ScrollView, StyleSheet,
  Text, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ErrorState from "../../src/components/ErrorState";
import { useAuth } from "../../src/hooks/useAuth";
import { getClientBookings } from "../../src/lib/bookings";
import { BOOKING_STATUS_LABELS, BOOKING_TYPE_LABELS } from "../../src/types/booking";
import type { Booking, BookingStatus } from "../../src/types/booking";

const STATUS_COLOR: Record<string, string> = {
  draft: "#6B7280", pending: "#F59E0B", accepted: "#16a34a",
  rejected: "#dc2626", quote_pending: "#7c3aed", quote_sent: "#7c3aed",
  quote_accepted: "#0ea5e9", scheduled: "#0ea5e9",
  on_the_way: "#E85D1F", arrived: "#E85D1F", in_progress: "#E85D1F",
  completion_pending: "#F59E0B", completed: "#16a34a",
  cancelled: "#6B7280", disputed: "#dc2626", closed: "#6B7280",
};

type TabKey = "active" | "done";

const ACTIVE_STATUSES: BookingStatus[] = [
  "pending", "accepted", "quote_pending", "quote_sent", "quote_accepted",
  "scheduled", "on_the_way", "arrived", "in_progress", "completion_pending",
];
const DONE_STATUSES: BookingStatus[] = ["completed", "cancelled", "rejected", "disputed", "closed"];

function formatDate(val?: string | null) {
  if (!val) return "—";
  return new Date(val).toLocaleDateString("fr-FR", { dateStyle: "medium" });
}

export default function ClientRequestsPage() {
  const router = useRouter();
  const auth = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("active");
  const channelRef = useRef<any>(null);

  const loadRequests = async () => {
    try {
      const { bookings: b, error: e } = await getClientBookings({ limit: 100 });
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
      await loadRequests();
      if (!auth.user || !mounted) return;
      const { supabase } = await import("../../src/lib/supabase");
      const ch = supabase
        .channel(`client-bookings-${auth.user.id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `client_id=eq.${auth.user.id}` },
          () => { if (mounted) loadRequests(); })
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

  const displayed = bookings.filter(b =>
    tab === "active"
      ? ACTIVE_STATUSES.includes(b.status as BookingStatus)
      : DONE_STATUSES.includes(b.status as BookingStatus)
  );

  if (loading) return (
    <SafeAreaView style={s.safe}>
      <View style={s.center}><ActivityIndicator size="large" color="#E85D1F" /></View>
    </SafeAreaView>
  );

  if (error) return (
    <SafeAreaView style={s.safe}>
      <ErrorState message={error} onRetry={() => { setLoading(true); setError(null); loadRequests(); }} />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        contentContainerStyle={s.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadRequests(); }} />}
      >
        <View style={s.headerRow}>
          <Text style={s.pageTitle}>Mes demandes</Text>
          <TouchableOpacity
            style={s.newBtn}
            onPress={() => router.push("/search" as any)}
          >
            <Text style={s.newBtnText}>+ Nouvelle</Text>
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={s.tabs}>
          {(["active", "done"] as TabKey[]).map(t => (
            <TouchableOpacity
              key={t}
              style={[s.tab, tab === t && s.tabActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[s.tabText, tab === t && s.tabTextActive]}>
                {t === "active" ? `En cours (${bookings.filter(b => ACTIVE_STATUSES.includes(b.status as BookingStatus)).length})` : `Terminées (${bookings.filter(b => DONE_STATUSES.includes(b.status as BookingStatus)).length})`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {displayed.length === 0 && (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>
              {tab === "active" ? "Aucune demande en cours." : "Aucun historique."}
            </Text>
            {tab === "active" && (
              <TouchableOpacity style={s.cta} onPress={() => router.push("/search" as any)}>
                <Text style={s.ctaText}>Trouver un artisan</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {displayed.map(booking => (
          <TouchableOpacity
            key={booking.id}
            style={s.card}
            onPress={() => router.push(`/booking/${booking.id}` as any)}
            activeOpacity={0.85}
          >
            <View style={s.cardTop}>
              <Text style={s.cardType}>{BOOKING_TYPE_LABELS[booking.booking_type] ?? booking.booking_type}</Text>
              <Text style={[s.statusBadge, { color: STATUS_COLOR[booking.status] ?? "#6B7280" }]}>
                ● {BOOKING_STATUS_LABELS[booking.status as BookingStatus] ?? booking.status}
              </Text>
            </View>

            <Text style={s.desc} numberOfLines={2}>{booking.description}</Text>
            <Text style={s.meta}>📍 {booking.address || "—"}</Text>
            <Text style={s.meta}>🗓 Créée le {formatDate(booking.created_at)}</Text>
            {booking.urgency_level === "very_urgent" && <Text style={s.urgent}>⚡ Très urgent</Text>}
            {booking.urgency_level === "urgent" && <Text style={s.urgent}>⚡ Urgent</Text>}

            {/* Liens rapides selon statut */}
            <View style={s.quickRow}>
              {["quote_sent", "quote_pending"].includes(booking.status) && (
                <TouchableOpacity
                  style={s.quickChip}
                  onPress={(e) => { e.stopPropagation?.(); router.push(`/quotes/${booking.id}` as any); }}
                >
                  <Text style={s.quickChipText}>📋 Voir le devis</Text>
                </TouchableOpacity>
              )}
              {["in_progress", "arrived", "on_the_way", "completion_pending"].includes(booking.status) && (
                <TouchableOpacity
                  style={[s.quickChip, { borderColor: "#E85D1F" }]}
                  onPress={(e) => { e.stopPropagation?.(); router.push(`/interventions/${booking.id}` as any); }}
                >
                  <Text style={[s.quickChipText, { color: "#E85D1F" }]}>🔧 Suivi</Text>
                </TouchableOpacity>
              )}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: 18, paddingBottom: 48 },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  pageTitle: { fontSize: 28, fontWeight: "900", color: "#1C1412", flex: 1 },
  newBtn: { backgroundColor: "#E85D1F", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 },
  newBtnText: { color: "white", fontWeight: "900", fontSize: 13 },
  tabs: { flexDirection: "row", backgroundColor: "#EDE5DF", borderRadius: 16, padding: 4, marginBottom: 18 },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 12 },
  tabActive: { backgroundColor: "white" },
  tabText: { fontSize: 13, fontWeight: "700", color: "#8F837D" },
  tabTextActive: { color: "#1C1412", fontWeight: "900" },
  emptyCard: { backgroundColor: "white", borderRadius: 20, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 24, alignItems: "center", gap: 14 },
  emptyText: { color: "#8F837D", fontSize: 14, fontWeight: "600" },
  cta: { backgroundColor: "#E85D1F", borderRadius: 14, paddingHorizontal: 20, paddingVertical: 10 },
  ctaText: { color: "white", fontWeight: "900", fontSize: 14 },
  card: { backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 16, marginBottom: 10 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 },
  cardType: { fontSize: 11, color: "#8F837D", fontWeight: "700" },
  statusBadge: { fontSize: 12, fontWeight: "800" },
  desc: { fontSize: 14, color: "#3A2E2A", lineHeight: 20, marginBottom: 6 },
  meta: { fontSize: 12, color: "#8F837D", marginBottom: 2 },
  urgent: { color: "#E85D1F", fontSize: 11, fontWeight: "800", marginTop: 4 },
  quickRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  quickChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, borderWidth: 1.5, borderColor: "#E7D8CF" },
  quickChipText: { fontSize: 12, fontWeight: "700", color: "#1C1412" },
});
