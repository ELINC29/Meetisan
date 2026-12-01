// LOT 3-10 — Espace demandes client + Design System M013
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  RefreshControl, ScrollView, StyleSheet,
  Text, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ErrorState from "../../src/components/ErrorState";
import { useAuth } from "../../src/hooks/useAuth";
import { getClientBookings } from "../../src/lib/bookings";
import { BOOKING_STATUS_LABELS, BOOKING_TYPE_LABELS } from "../../src/types/booking";
import type { Booking, BookingStatus } from "../../src/types/booking";
import { Colors, Radius, Spacing, Typography } from "../../src/design/tokens";
import { Button, EmptyState, StatusIndicator } from "../../src/components/ui";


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
      <View style={s.center}><EmptyState icon="⏳" title="Chargement..." variant="compact" /></View>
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
          <Button label="+ Nouvelle" size="sm" onPress={() => router.push("/search" as any)} />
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
          <EmptyState
            icon={tab === "active" ? "📋" : "📂"}
            title={tab === "active" ? "Aucune demande en cours" : "Aucun historique"}
            action={tab === "active" ? { label: "Trouver un artisan", onPress: () => router.push("/search" as any) } : undefined}
            variant="compact"
          />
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
              <StatusIndicator status={booking.status} label={BOOKING_STATUS_LABELS[booking.status as BookingStatus] ?? booking.status} />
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
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: Spacing[4], paddingBottom: Spacing[12] },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: Spacing[4] },
  pageTitle: { fontSize: Typography.size['3xl'], fontWeight: Typography.weight.black, color: Colors.textPrimary, flex: 1 },
  tabs: { flexDirection: "row", backgroundColor: Colors.surfaceMuted, borderRadius: Radius.lg, padding: 4, marginBottom: Spacing[4] },
  tab: { flex: 1, paddingVertical: Spacing[2], alignItems: "center", borderRadius: Radius.md },
  tabActive: { backgroundColor: Colors.surface },
  tabText: { fontSize: Typography.size.base, fontWeight: Typography.weight.bold, color: Colors.textTertiary },
  tabTextActive: { color: Colors.textPrimary, fontWeight: Typography.weight.black },
  card: { backgroundColor: Colors.surface, borderRadius: Radius['2xl'], borderWidth: 1.5, borderColor: Colors.border, padding: Spacing[4], marginBottom: Spacing[2] },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: Spacing[2] },
  cardType: { fontSize: Typography.size.xs, color: Colors.textTertiary, fontWeight: Typography.weight.bold },
  desc: { fontSize: Typography.size.md, color: Colors.textPrimary, lineHeight: 20, marginBottom: Spacing[1] },
  meta: { fontSize: Typography.size.xs, color: Colors.textTertiary, marginBottom: 2 },
  urgent: { color: Colors.primary, fontSize: Typography.size.xs, fontWeight: Typography.weight.extrabold, marginTop: Spacing[1] },
  quickRow: { flexDirection: "row", gap: Spacing[2], marginTop: Spacing[2] },
  quickChip: { paddingHorizontal: Spacing[3], paddingVertical: Spacing[1], borderRadius: Radius.md, borderWidth: 1.5, borderColor: Colors.border },
  quickChipText: { fontSize: Typography.size.xs, fontWeight: Typography.weight.bold, color: Colors.textPrimary },
});
