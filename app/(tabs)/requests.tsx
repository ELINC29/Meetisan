import { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ErrorState from "../../src/components/ErrorState";
import { supabase } from "../../src/lib/supabase";

type Booking = {
  id: string;
  client_id: string | null;
  artisan_id: string | null;
  description: string | null;
  address: string | null;
  scheduled_at: string | null;
  is_express: boolean | null;
  status: string | null;
  created_at: string | null;
};

type ArtisanMini = {
  id: string;
  full_name: string | null;
  city: string | null;
  quartier: string | null;
  phone: string | null;
};

type BookingWithArtisan = Booking & {
  artisan?: ArtisanMini | null;
};

function formatDate(value?: string | null) {
  if (!value) return "Non précisée";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fr-FR");
}

function statusLabel(status?: string | null) {
  switch (status) {
    case "pending":
      return "⏳ En attente";
    case "accepted":
      return "✅ Acceptée";
    case "cancelled":
      return "❌ Refusée";
    case "completed":
      return "🏁 Terminée";
    default:
      return "📄 Inconnue";
  }
}

export default function ClientRequestsPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [requests, setRequests] = useState<BookingWithArtisan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<any>(null);

  const loadRequests = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setRequests([]);
        return;
      }

      const { data: bookings, error: bookingsError } = await supabase
        .from("bookings")
        .select("id, client_id, artisan_id, description, address, scheduled_at, is_express, status, created_at")
        .eq("client_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (bookingsError) throw bookingsError;

      const bookingList = (bookings as Booking[]) || [];

      const artisanIds = Array.from(
        new Set(bookingList.map((b) => b.artisan_id).filter(Boolean))
      ) as string[];

      let artisansMap = new Map<string, ArtisanMini>();

      if (artisanIds.length > 0) {
        const { data: artisans, error: artisansError } = await supabase
          .from("artisans")
          .select("id, full_name, city, quartier, phone")
          .in("id", artisanIds);

        if (artisansError) throw artisansError;

        artisansMap = new Map(
          ((artisans as ArtisanMini[]) || []).map((a) => [a.id, a])
        );
      }

      const merged: BookingWithArtisan[] = bookingList.map((booking) => ({
        ...booking,
        artisan: booking.artisan_id
          ? artisansMap.get(booking.artisan_id) || null
          : null,
      }));

      setRequests(merged);
    } catch (error) {
      console.error("Erreur chargement demandes client:", error);
      setError("Impossible de charger tes demandes. Réessaie.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const setupRealtime = async () => {
      await loadRequests();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !mounted) return;

      const channel = supabase
        .channel(`client-requests-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "bookings",
            filter: `client_id=eq.${user.id}`,
          },
          async () => {
            await loadRequests();
          }
        )
        .subscribe();

      channelRef.current = channel;
    };

    setupRealtime();

    return () => {
      mounted = false;
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    setError(null);
    await loadRequests();
  };

  const reload = async () => {
    setLoading(true);
    setError(null);
    await loadRequests();
  };

  const stats = useMemo(() => {
    return {
      pending: requests.filter((r) => r.status === "pending").length,
      accepted: requests.filter((r) => r.status === "accepted").length,
      completed: requests.filter((r) => r.status === "completed").length,
      cancelled: requests.filter((r) => r.status === "cancelled").length,
    };
  }, [requests]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F35B04" />
          <Text style={styles.loadingText}>Chargement des demandes...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safe}>
        <ErrorState message={error} onRetry={reload} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <Text style={styles.pageTitle}>Mes demandes</Text>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.pending}</Text>
            <Text style={styles.statLabel}>En attente</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.accepted}</Text>
            <Text style={styles.statLabel}>Acceptées</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.completed}</Text>
            <Text style={styles.statLabel}>Terminées</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.cancelled}</Text>
            <Text style={styles.statLabel}>Refusées</Text>
          </View>
        </View>

        {requests.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>📭</Text>
            <Text style={styles.emptyTitle}>Aucune demande envoyée</Text>
            <Text style={styles.emptyText}>
              Tes demandes de mission apparaîtront ici.
            </Text>
          </View>
        ) : (
          requests.map((request) => (
            <View key={request.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>
                  {request.artisan?.full_name || "Artisan"}
                </Text>
                <Text style={styles.status}>{statusLabel(request.status)}</Text>
              </View>

              <Text style={styles.meta}>
                📍 {request.artisan?.quartier || "-"},{" "}
                {request.artisan?.city || "-"}
              </Text>

              <Text style={styles.desc}>
                {request.description || "Aucune description"}
              </Text>

              <Text style={styles.meta}>
                🛠️ Adresse intervention : {request.address || "Non précisée"}
              </Text>

              <Text style={styles.meta}>
                🕒 Date souhaitée : {formatDate(request.scheduled_at)}
              </Text>

              <Text style={styles.meta}>
                📅 Envoyée le : {formatDate(request.created_at)}
              </Text>

              {request.is_express ? (
                <Text style={styles.express}>⚡ Intervention express</Text>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F6F1EA",
  },
  container: {
    padding: 18,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 12,
    color: "#7B6F6A",
    fontWeight: "600",
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 18,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: "white",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    alignItems: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 6,
  },
  statLabel: {
    fontSize: 13,
    color: "#8F837D",
    fontWeight: "700",
    textAlign: "center",
  },
  emptyCard: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 24,
    alignItems: "center",
    marginTop: 8,
  },
  emptyEmoji: { fontSize: 40, marginBottom: 8 },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 6,
  },
  emptyText: {
    textAlign: "center",
    color: "#8F837D",
    fontSize: 14,
    lineHeight: 20,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginTop: 12,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: "900",
    color: "#1C1412",
  },
  status: {
    fontSize: 12,
    color: "#E85D1F",
    fontWeight: "800",
  },
  desc: {
    fontSize: 14,
    color: "#3A2E2A",
    lineHeight: 20,
    marginBottom: 8,
    marginTop: 6,
  },
  meta: {
    fontSize: 13,
    color: "#8F837D",
    marginBottom: 4,
    lineHeight: 18,
  },
  express: {
    marginTop: 6,
    color: "#E85D1F",
    fontWeight: "800",
  },
});