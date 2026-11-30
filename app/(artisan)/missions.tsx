import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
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

type ClientProfile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  city: string | null;
  quartier: string | null;
};

type BookingWithClient = Booking & {
  client?: ClientProfile | null;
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
      return "En attente";
    case "accepted":
      return "Acceptée";
    case "cancelled":
      return "Refusée";
    case "completed":
      return "Terminée";
    default:
      return "Inconnue";
  }
}

export default function ArtisanMissionsPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [missions, setMissions] = useState<BookingWithClient[]>([]);
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<any>(null);

  const loadMissions = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setMissions([]);
        return;
      }

      const { data: artisan, error: artisanError } = await supabase
        .from("artisans")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (artisanError) throw artisanError;

      if (!artisan?.id) {
        setMissions([]);
        return;
      }

      const { data: bookings, error: bookingsError } = await supabase
        .from("bookings")
        .select("id, client_id, artisan_id, description, address, scheduled_at, is_express, status, created_at")
        .eq("artisan_id", artisan.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (bookingsError) throw bookingsError;

      const bookingsList = (bookings as Booking[]) || [];

      const clientIds = Array.from(
        new Set(bookingsList.map((b) => b.client_id).filter(Boolean))
      ) as string[];

      let clientsMap = new Map<string, ClientProfile>();

      if (clientIds.length > 0) {
        const { data: clients, error: clientsError } = await supabase
          .from("profiles")
          .select("id, full_name, phone, city, quartier")
          .in("id", clientIds);

        if (clientsError) throw clientsError;

        clientsMap = new Map(
          ((clients as ClientProfile[]) || []).map((c) => [c.id, c])
        );
      }

      const merged: BookingWithClient[] = bookingsList.map((booking) => ({
        ...booking,
        client: booking.client_id ? clientsMap.get(booking.client_id) || null : null,
      }));

      setMissions(merged);
    } catch (error) {
      console.error("Erreur missions artisan:", error);
      setError("Impossible de charger tes missions. Réessaie.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const setupRealtime = async () => {
      await loadMissions();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !mounted) return;

      const { data: artisan } = await supabase
        .from("artisans")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!artisan?.id || !mounted) return;

      const channel = supabase
        .channel(`artisan-missions-${artisan.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "bookings",
            filter: `artisan_id=eq.${artisan.id}`,
          },
          async () => {
            await loadMissions();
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
    await loadMissions();
  };

  const reload = async () => {
    setLoading(true);
    setError(null);
    await loadMissions();
  };

  const updateMissionStatus = async (
    bookingId: string,
    newStatus: "accepted" | "cancelled" | "completed"
  ) => {
    try {
      setBusyId(bookingId);

      const { error } = await supabase
        .from("bookings")
        .update({ status: newStatus })
        .eq("id", bookingId);

      if (error) throw error;

      setMissions((prev) =>
        prev.map((mission) =>
          mission.id === bookingId
            ? { ...mission, status: newStatus }
            : mission
        )
      );

      const message =
        newStatus === "accepted"
          ? "Mission acceptée."
          : newStatus === "cancelled"
          ? "Mission refusée."
          : "Mission marquée comme terminée.";

      Alert.alert("Succès", message);
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Impossible de mettre à jour la mission.");
    } finally {
      setBusyId(null);
    }
  };

  const pendingMissions = useMemo(
    () => missions.filter((m) => m.status === "pending"),
    [missions]
  );

  const acceptedMissions = useMemo(
    () => missions.filter((m) => m.status === "accepted"),
    [missions]
  );

  const completedMissions = useMemo(
    () => missions.filter((m) => m.status === "completed"),
    [missions]
  );

  const cancelledMissions = useMemo(
    () => missions.filter((m) => m.status === "cancelled"),
    [missions]
  );

  const renderMissionCard = (mission: BookingWithClient) => {
    const isBusy = busyId === mission.id;

    return (
      <View key={mission.id} style={styles.card}>
        <View style={styles.topRow}>
          <Text style={styles.cardTitle}>Mission</Text>
          <Text style={styles.status}>{statusLabel(mission.status)}</Text>
        </View>

        <Text style={styles.clientName}>
          👤 {mission.client?.full_name || "Client"}
        </Text>

        {!!mission.client?.quartier || !!mission.client?.city ? (
          <Text style={styles.meta}>
            📍 {mission.client?.quartier || "-"}, {mission.client?.city || "-"}
          </Text>
        ) : null}

        <Text style={styles.desc}>
          {mission.description || "Aucune description"}
        </Text>

        <Text style={styles.meta}>
          🛠️ Adresse intervention : {mission.address || "Non précisée"}
        </Text>

        <Text style={styles.meta}>
          🕒 Date souhaitée : {formatDate(mission.scheduled_at)}
        </Text>

        <Text style={styles.meta}>
          📅 Créée le : {formatDate(mission.created_at)}
        </Text>

        {mission.is_express ? (
          <Text style={styles.express}>⚡ Intervention express</Text>
        ) : null}

        {mission.status === "pending" && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              disabled={isBusy}
              onPress={() => updateMissionStatus(mission.id, "cancelled")}
            >
              <Text style={styles.secondaryBtnText}>
                {isBusy ? "..." : "Refuser"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryBtn}
              disabled={isBusy}
              onPress={() => updateMissionStatus(mission.id, "accepted")}
            >
              <Text style={styles.primaryBtnText}>
                {isBusy ? "..." : "Accepter"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {mission.status === "accepted" && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.doneBtn}
              disabled={isBusy}
              onPress={() => updateMissionStatus(mission.id, "completed")}
            >
              <Text style={styles.doneBtnText}>
                {isBusy ? "..." : "Terminer la mission"}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#E85D1F" />
          <Text style={styles.loadingText}>Chargement des missions...</Text>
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
        <Text style={styles.pageTitle}>Mes missions</Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>En attente</Text>
          {pendingMissions.length > 0 ? (
            pendingMissions.map(renderMissionCard)
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Aucune mission en attente.</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Acceptées</Text>
          {acceptedMissions.length > 0 ? (
            acceptedMissions.map(renderMissionCard)
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Aucune mission acceptée.</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Terminées</Text>
          {completedMissions.length > 0 ? (
            completedMissions.map(renderMissionCard)
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Aucune mission terminée.</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Refusées</Text>
          {cancelledMissions.length > 0 ? (
            cancelledMissions.map(renderMissionCard)
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Aucune mission refusée.</Text>
            </View>
          )}
        </View>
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
  section: {
    marginBottom: 22,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 12,
  },
  emptyCard: {
    backgroundColor: "white",
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 16,
  },
  emptyText: {
    color: "#8F837D",
    fontSize: 14,
    fontWeight: "600",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: "#1C1412",
  },
  status: {
    fontSize: 12,
    color: "#E85D1F",
    fontWeight: "800",
  },
  clientName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1C1412",
    marginBottom: 6,
  },
  desc: {
    fontSize: 14,
    color: "#3A2E2A",
    lineHeight: 20,
    marginBottom: 8,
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
    marginBottom: 12,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#FFFDFC",
  },
  secondaryBtnText: {
    color: "#3A2E2A",
    fontWeight: "800",
  },
  primaryBtn: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: "#E85D1F",
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "white",
    fontWeight: "800",
  },
  doneBtn: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: "#1C0A00",
    paddingVertical: 12,
    alignItems: "center",
  },
  doneBtnText: {
    color: "white",
    fontWeight: "800",
  },
});