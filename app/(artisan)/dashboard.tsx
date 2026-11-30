import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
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

type ArtisanProfile = {
  id: string;
  user_id: string;
  full_name: string | null;
  phone: string | null;
  city: string | null;
  quartier: string | null;
  address_precision: string | null;
  bio: string | null;
  rating_avg: number | null;
  jobs_count: number | null;
  plan: string | null;
  badge: string | null;
  verification_status: string | null;
  is_verified: boolean | null;
  avatar_url: string | null;
  is_available: boolean | null;
  base_price: number | null;
};

type Mission = {
  id: string;
  status: string | null;
  description: string | null;
  address: string | null;
  scheduled_at: string | null;
  is_express: boolean | null;
  client_id: string | null;
  created_at: string | null;
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}

function formatDate(value?: string | null) {
  if (!value) return "Non précisée";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("fr-FR");
}

export default function ArtisanDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [artisan, setArtisan] = useState<ArtisanProfile | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [newMissionAlert, setNewMissionAlert] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastInsertedMissionIdRef = useRef<string | null>(null);

  const channelRef = useRef<any>(null);

  const loadData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data: artisanData, error: artisanError } = await supabase
        .from("artisans")
        .select("id, user_id, full_name, phone, city, quartier, address_precision, bio, rating_avg, jobs_count, plan, badge, verification_status, is_verified, avatar_url, is_available, base_price")
        .eq("user_id", user.id)
        .maybeSingle();

      if (artisanError) throw artisanError;
      setArtisan(artisanData);

      if (artisanData?.id) {
        const { data: missionsData, error: missionsError } = await supabase
          .from("bookings")
          .select("id, artisan_id, client_id, status, description, address, scheduled_at, is_express, created_at")
          .eq("artisan_id", artisanData.id)
          .order("created_at", { ascending: false })
          .limit(50);

        if (missionsError) throw missionsError;
        setMissions((missionsData as Mission[]) || []);
      } else {
        setMissions([]);
      }
    } catch (error) {
      console.error("Erreur dashboard artisan:", error);
      setError("Impossible de charger le tableau de bord. Réessaie.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const setupRealtime = async () => {
      await loadData();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !mounted) return;

      const { data: artisanData } = await supabase
        .from("artisans")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!artisanData?.id || !mounted) return;

      const channel = supabase
        .channel(`artisan-dashboard-${artisanData.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "bookings",
            filter: `artisan_id=eq.${artisanData.id}`,
          },
          async (payload: any) => {
            if (payload.eventType === "INSERT") {
              const newRow = payload.new;
              if (
                newRow?.id &&
                newRow?.status === "pending" &&
                newRow.id !== lastInsertedMissionIdRef.current
              ) {
                lastInsertedMissionIdRef.current = newRow.id;
                setNewMissionAlert(true);
              }
            }

            await loadData();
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
    await loadData();
  };

  const reload = async () => {
    setLoading(true);
    setError(null);
    await loadData();
  };

  const pendingMissions = useMemo(
    () => missions.filter((m) => m.status === "pending").length,
    [missions]
  );

  const acceptedMissions = useMemo(
    () => missions.filter((m) => m.status === "accepted").length,
    [missions]
  );

  const completedMissions = useMemo(
    () => missions.filter((m) => m.status === "completed").length,
    [missions]
  );

  const cancelledMissions = useMemo(
    () => missions.filter((m) => m.status === "cancelled").length,
    [missions]
  );

  const verificationLabel =
    artisan?.verification_status === "verified"
      ? "✅ Vérifié"
      : artisan?.verification_status === "pending"
      ? "⏳ Vérification en attente"
      : "📄 Vérification en attente";

  const availabilityLabel = artisan?.is_available
    ? "🟢 Disponible"
    : "⚪ Indisponible";

  const latestMissions = useMemo(() => missions.slice(0, 3), [missions]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color="#E85D1F" />
          <Text style={styles.loaderText}>Chargement du dashboard...</Text>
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
        {newMissionAlert && (
          <View style={styles.liveAlert}>
            <View style={{ flex: 1 }}>
              <Text style={styles.liveAlertTitle}>🔔 Nouvelle mission reçue</Text>
              <Text style={styles.liveAlertText}>
                Un client vient de t’envoyer une nouvelle demande.
              </Text>
            </View>

            <View style={styles.liveAlertActions}>
              <TouchableOpacity
                style={styles.liveAlertBtn}
                onPress={() => {
                  setNewMissionAlert(false);
                  router.push("/(artisan)/missions");
                }}
              >
                <Text style={styles.liveAlertBtnText}>Voir</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.liveAlertClose}
                onPress={() => setNewMissionAlert(false)}
              >
                <Text style={styles.liveAlertCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.hello}>{getGreeting()} 👋</Text>
              <Text style={styles.name}>{artisan?.full_name || "Artisan"}</Text>
              <Text style={styles.subtitle}>
                Gère tes missions et développe ton activité.
              </Text>
            </View>

            {artisan?.avatar_url ? (
              <Image source={{ uri: artisan.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarPlaceholderText}>👤</Text>
              </View>
            )}
          </View>

          <View style={styles.rowWrap}>
            <View style={styles.locationPill}>
              <Text style={styles.locationText}>
                📍 {artisan?.quartier || "Zone"}, {artisan?.city || "Ville"}
              </Text>
            </View>

            <View
              style={[
                styles.statusPill,
                artisan?.is_available
                  ? styles.availablePill
                  : styles.unavailablePill,
              ]}
            >
              <Text style={styles.statusPillText}>{availabilityLabel}</Text>
            </View>
          </View>

          <View style={styles.priceBox}>
            <Text style={styles.priceLabel}>Tarif de base</Text>
            <Text style={styles.priceValue}>
              {artisan?.base_price ? `${artisan.base_price} FCFA` : "Non défini"}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{pendingMissions}</Text>
            <Text style={styles.statLabel}>En attente</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{acceptedMissions}</Text>
            <Text style={styles.statLabel}>Acceptées</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{completedMissions}</Text>
            <Text style={styles.statLabel}>Terminées</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{cancelledMissions}</Text>
            <Text style={styles.statLabel}>Refusées</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {artisan?.rating_avg ? Number(artisan.rating_avg).toFixed(1) : "-"}
            </Text>
            <Text style={styles.statLabel}>Note</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{artisan?.jobs_count || 0}</Text>
            <Text style={styles.statLabel}>Total jobs</Text>
          </View>
        </View>

        <View style={styles.alertCard}>
          <Text style={styles.alertTitle}>⚠️ Statut du profil</Text>
          <Text style={styles.alertText}>
            {verificationLabel}. Complète ton profil pour être plus visible.
          </Text>
          <TouchableOpacity
            style={styles.alertBtn}
            onPress={() => router.push("/(artisan)/profile")}
          >
            <Text style={styles.alertBtnText}>Compléter →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.planCard}>
          <View>
            <Text style={styles.planTitle}>Mon abonnement</Text>
            <Text style={styles.planValue}>
              {artisan?.plan || "starter"} • {artisan?.badge || "Nouveau"}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.planBtn}
            onPress={() => router.push("/(artisan)/profile")}
          >
            <Text style={styles.planBtnText}>Voir profil</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Dernières missions</Text>
          <TouchableOpacity onPress={() => router.push("/(artisan)/missions")}>
            <Text style={styles.sectionLink}>Voir tout →</Text>
          </TouchableOpacity>
        </View>

        {latestMissions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>📭</Text>
            <Text style={styles.emptyTitle}>Pas encore de missions</Text>
            <Text style={styles.emptyText}>
              Les demandes des clients apparaîtront ici.
            </Text>
          </View>
        ) : (
          latestMissions.map((m) => (
            <View key={m.id} style={styles.missionCard}>
              <View style={styles.missionTop}>
                <Text style={styles.missionTitle}>Mission</Text>
                <Text style={styles.missionStatus}>{m.status || "pending"}</Text>
              </View>

              <Text style={styles.missionDesc}>
                {m.description || "Aucune description"}
              </Text>

              <Text style={styles.missionMeta}>
                📍 {m.address || "Adresse non précisée"}
              </Text>

              <Text style={styles.missionMeta}>
                🕒 {formatDate(m.scheduled_at)}
              </Text>

              {m.is_express ? (
                <Text style={styles.express}>⚡ Intervention express</Text>
              ) : null}

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => router.push("/(artisan)/missions")}
              >
                <Text style={styles.primaryBtnText}>Gérer cette mission</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  container: { padding: 18, paddingBottom: 40 },
  loaderWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loaderText: {
    marginTop: 12,
    color: "#7B6F6A",
    fontWeight: "600",
  },
  liveAlert: {
    backgroundColor: "#FFF4ED",
    borderWidth: 1.5,
    borderColor: "#F1C8B5",
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  liveAlertTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 4,
  },
  liveAlertText: {
    fontSize: 13,
    color: "#7B6F6A",
    lineHeight: 18,
  },
  liveAlertActions: {
    alignItems: "center",
    gap: 8,
  },
  liveAlertBtn: {
    backgroundColor: "#E85D1F",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  liveAlertBtnText: {
    color: "white",
    fontWeight: "800",
  },
  liveAlertClose: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#E7D8CF",
    alignItems: "center",
    justifyContent: "center",
  },
  liveAlertCloseText: {
    color: "#1C1412",
    fontWeight: "900",
  },
  hero: {
    backgroundColor: "#1C0A00",
    borderRadius: 26,
    padding: 22,
    marginBottom: 16,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  hello: {
    color: "#F6C8B0",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 4,
  },
  name: {
    color: "white",
    fontSize: 30,
    fontWeight: "900",
    marginBottom: 8,
  },
  subtitle: {
    color: "#E8D7CF",
    fontSize: 14,
    lineHeight: 20,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 22,
    marginLeft: 14,
  },
  avatarPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: "#2A130B",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 14,
  },
  avatarPlaceholderText: {
    fontSize: 28,
  },
  rowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },
  locationPill: {
    backgroundColor: "#2A130B",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locationText: { color: "white", fontSize: 12, fontWeight: "700" },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  availablePill: {
    backgroundColor: "#153E2B",
  },
  unavailablePill: {
    backgroundColor: "#3A2A2A",
  },
  statusPillText: {
    color: "white",
    fontSize: 12,
    fontWeight: "800",
  },
  priceBox: {
    backgroundColor: "#2A130B",
    borderRadius: 18,
    padding: 14,
  },
  priceLabel: {
    color: "#C9B7AE",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
  },
  priceValue: {
    color: "white",
    fontSize: 20,
    fontWeight: "900",
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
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
  alertCard: {
    backgroundColor: "#FFF2EB",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#F1C8B5",
    padding: 18,
    marginBottom: 16,
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 8,
  },
  alertText: {
    fontSize: 14,
    color: "#7B6F6A",
    lineHeight: 20,
    marginBottom: 12,
  },
  alertBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#E85D1F",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  alertBtnText: { color: "white", fontWeight: "800" },
  planCard: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  planTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 4,
  },
  planValue: {
    fontSize: 14,
    color: "#8F837D",
    fontWeight: "700",
  },
  planBtn: {
    backgroundColor: "#1C0A00",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  planBtnText: { color: "white", fontWeight: "900" },
  sectionHeader: {
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#1C1412",
  },
  sectionLink: {
    color: "#E85D1F",
    fontWeight: "900",
    fontSize: 14,
  },
  emptyCard: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 24,
    alignItems: "center",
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
  missionCard: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 14,
  },
  missionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  missionTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#1C1412",
  },
  missionStatus: {
    color: "#E85D1F",
    fontWeight: "800",
    fontSize: 12,
  },
  missionDesc: {
    fontSize: 14,
    color: "#3A2E2A",
    lineHeight: 20,
    marginBottom: 8,
  },
  missionMeta: {
    fontSize: 13,
    color: "#8F837D",
    marginBottom: 4,
  },
  express: {
    marginTop: 4,
    color: "#E85D1F",
    fontWeight: "800",
    marginBottom: 12,
  },
  primaryBtn: {
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: "#E85D1F",
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "white",
    fontWeight: "800",
  },
});