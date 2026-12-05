import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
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
import { LiquidColors, LiquidShadows, Radius, Spacing, Typography } from "../../src/design/tokens";
import { FontFamilies, useLiquidFonts } from "../../src/design/fonts";
import { EmptyState } from "../../src/components/ui";
import { LiquidAvatar, LiquidBadge, GlassCard } from "../../src/design/components";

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

function getMissionStatusVariant(status: string | null): "gold" | "green" | "muted" | "error" | "success" {
  switch (status) {
    case "pending": return "gold";
    case "accepted": return "green";
    case "completed": return "success";
    case "cancelled": return "error";
    default: return "muted";
  }
}

function getMissionStatusLabel(status: string | null) {
  switch (status) {
    case "pending": return "En attente";
    case "accepted": return "Acceptée";
    case "completed": return "Terminée";
    case "cancelled": return "Annulée";
    default: return status ?? "Inconnu";
  }
}

export default function ArtisanDashboard() {
  const router = useRouter();
  useLiquidFonts();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [artisan, setArtisan] = useState<ArtisanProfile | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [newMissionAlert, setNewMissionAlert] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastInsertedMissionIdRef = useRef<string | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const loadData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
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
    } catch (err) {
      console.error("Erreur dashboard artisan:", err);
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
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !mounted) return;

      const { data: artisanData } = await supabase
        .from("artisans").select("id").eq("user_id", user.id).maybeSingle();

      if (!artisanData?.id || !mounted) return;

      const channel = supabase
        .channel(`artisan-dashboard-${artisanData.id}`)
        .on("postgres_changes", {
          event: "*", schema: "public", table: "bookings",
          filter: `artisan_id=eq.${artisanData.id}`,
        }, async (payload: { eventType: string; new: { id?: string; status?: string } }) => {
          if (payload.eventType === "INSERT") {
            const newRow = payload.new;
            if (newRow?.id && newRow?.status === "pending" && newRow.id !== lastInsertedMissionIdRef.current) {
              lastInsertedMissionIdRef.current = newRow.id;
              setNewMissionAlert(true);
            }
          }
          await loadData();
        })
        .subscribe();

      channelRef.current = channel;
    };

    setupRealtime();

    return () => {
      mounted = false;
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, []);

  const onRefresh = async () => { setRefreshing(true); setError(null); await loadData(); };
  const reload = async () => { setLoading(true); setError(null); await loadData(); };

  const pendingMissions = useMemo(() => missions.filter((m) => m.status === "pending").length, [missions]);
  const acceptedMissions = useMemo(() => missions.filter((m) => m.status === "accepted").length, [missions]);
  const completedMissions = useMemo(() => missions.filter((m) => m.status === "completed").length, [missions]);
  const cancelledMissions = useMemo(() => missions.filter((m) => m.status === "cancelled").length, [missions]);
  const latestMissions = useMemo(() => missions.slice(0, 3), [missions]);

  const verificationBadge = artisan?.verification_status === "verified" || artisan?.is_verified
    ? "Vérifié ✓"
    : artisan?.verification_status === "pending"
    ? "En attente"
    : "Non vérifié";

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <EmptyState icon="⏳" title="Chargement..." variant="compact" />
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
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={LiquidColors.gold}
            colors={[LiquidColors.gold]}
          />
        }
      >
        {/* ── Live mission alert */}
        {newMissionAlert ? (
          <View style={styles.liveAlert}>
            <View style={styles.liveAlertDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.liveAlertTitle}>Nouvelle mission reçue</Text>
              <Text style={styles.liveAlertText}>Un client vient de t'envoyer une demande.</Text>
            </View>
            <View style={styles.liveAlertActions}>
              <TouchableOpacity
                style={styles.liveAlertBtn}
                onPress={() => { setNewMissionAlert(false); router.push("/(artisan)/missions"); }}
              >
                <Text style={styles.liveAlertBtnText}>Voir</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.liveAlertClose} onPress={() => setNewMissionAlert(false)}>
                <Text style={styles.liveAlertCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* ── Hero card */}
        <GlassCard style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroGreeting}>{getGreeting()}</Text>
              <Text style={styles.heroName}>{artisan?.full_name || "Artisan"}</Text>
              <Text style={styles.heroSubtitle}>Gère tes missions et développe ton activité.</Text>
            </View>
            <LiquidAvatar name={artisan?.full_name} uri={artisan?.avatar_url} size="lg" dark />
          </View>

          {/* Location + status pills */}
          <View style={styles.pillsRow}>
            <View style={styles.locationPill}>
              <Text style={styles.pillText}>📍 {artisan?.quartier || "Zone"}, {artisan?.city || "Ville"}</Text>
            </View>
            <View style={[styles.statusPill, artisan?.is_available ? styles.pillAvailable : styles.pillUnavailable]}>
              <Text style={styles.pillText}>
                {artisan?.is_available ? "🟢 Disponible" : "⚪ Indisponible"}
              </Text>
            </View>
          </View>

          {/* Rating + badge */}
          <View style={styles.ratingRow}>
            <View style={styles.ratingBox}>
              <Text style={styles.ratingStars}>★★★★★</Text>
              <Text style={styles.ratingValue}>
                {artisan?.rating_avg ? Number(artisan.rating_avg).toFixed(1) : "—"}
              </Text>
            </View>
            <LiquidBadge
              label={verificationBadge}
              variant={artisan?.is_verified || artisan?.verification_status === "verified" ? "success" : "muted"}
            />
            {artisan?.badge ? (
              <LiquidBadge label={artisan.badge} variant="gold" />
            ) : null}
          </View>

          {/* Tarif de base */}
          <View style={styles.tarifBox}>
            <Text style={styles.tarifLabel}>Tarif de base</Text>
            <Text style={styles.tarifValue}>
              {artisan?.base_price ? `${artisan.base_price.toLocaleString()} FCFA` : "Non défini"}
            </Text>
          </View>
        </GlassCard>

        {/* ── Stats grid */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{pendingMissions}</Text>
            <Text style={styles.statLabel}>En attente</Text>
            <View style={[styles.statAccent, { backgroundColor: LiquidColors.gold }]} />
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{acceptedMissions}</Text>
            <Text style={styles.statLabel}>Acceptées</Text>
            <View style={[styles.statAccent, { backgroundColor: LiquidColors.primaryLight }]} />
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{completedMissions}</Text>
            <Text style={styles.statLabel}>Terminées</Text>
            <View style={[styles.statAccent, { backgroundColor: LiquidColors.success }]} />
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{cancelledMissions}</Text>
            <Text style={styles.statLabel}>Annulées</Text>
            <View style={[styles.statAccent, { backgroundColor: LiquidColors.error }]} />
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {artisan?.rating_avg ? Number(artisan.rating_avg).toFixed(1) : "—"}
            </Text>
            <Text style={styles.statLabel}>Note</Text>
            <View style={[styles.statAccent, { backgroundColor: LiquidColors.goldLight }]} />
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{artisan?.jobs_count || 0}</Text>
            <Text style={styles.statLabel}>Total jobs</Text>
            <View style={[styles.statAccent, { backgroundColor: LiquidColors.primary }]} />
          </View>
        </View>

        {/* ── Profil alert */}
        {!artisan?.is_verified ? (
          <View style={styles.profileAlert}>
            <Text style={styles.alertIcon}>⚠️</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.alertTitle}>Statut du profil</Text>
              <Text style={styles.alertText}>
                {verificationBadge}. Complète ton profil pour être plus visible.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.alertBtn}
              onPress={() => router.push("/(artisan)/profile")}
            >
              <Text style={styles.alertBtnText}>Compléter</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* ── Abonnement */}
        <View style={styles.planCard}>
          <View>
            <Text style={styles.planOverline}>ABONNEMENT</Text>
            <Text style={styles.planName}>{artisan?.plan || "starter"}</Text>
            <Text style={styles.planBadge}>{artisan?.badge || "Nouveau"}</Text>
          </View>
          <TouchableOpacity
            style={styles.planBtn}
            onPress={() => router.push("/(artisan)/profile")}
          >
            <Text style={styles.planBtnText}>Voir profil →</Text>
          </TouchableOpacity>
        </View>

        {/* ── Dernières missions */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionOverline}>ACTIVITÉ</Text>
            <Text style={styles.sectionTitle}>Dernières missions</Text>
            <View style={styles.sectionRule} />
          </View>
          <TouchableOpacity onPress={() => router.push("/(artisan)/missions")}>
            <Text style={styles.sectionLink}>Voir tout →</Text>
          </TouchableOpacity>
        </View>

        {latestMissions.length === 0 ? (
          <EmptyState
            icon="📭"
            title="Pas encore de missions"
            description="Les demandes des clients apparaîtront ici."
            variant="compact"
          />
        ) : (
          latestMissions.map((m) => (
            <View key={m.id} style={styles.missionCard}>
              <View style={styles.missionTop}>
                <Text style={styles.missionTitle}>Mission</Text>
                <LiquidBadge
                  label={getMissionStatusLabel(m.status)}
                  variant={getMissionStatusVariant(m.status)}
                />
              </View>

              <Text style={styles.missionDesc}>{m.description || "Aucune description"}</Text>

              <Text style={styles.missionMeta}>📍 {m.address || "Adresse non précisée"}</Text>
              <Text style={styles.missionMeta}>🕒 {formatDate(m.scheduled_at)}</Text>

              {m.is_express ? (
                <Text style={styles.expressTag}>⚡ Intervention express</Text>
              ) : null}

              <TouchableOpacity
                style={styles.missionBtn}
                onPress={() => router.push("/(artisan)/missions")}
              >
                <Text style={styles.missionBtnText}>Gérer cette mission →</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        <View style={{ height: Spacing[6] }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LiquidColors.creamDark },
  container: { padding: Spacing[4], paddingBottom: Spacing[10] },

  /* ── Live alert */
  liveAlert: {
    backgroundColor: "rgba(196,152,42,0.1)",
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    borderRadius: Radius.xl,
    padding: Spacing[4],
    marginBottom: Spacing[4],
    flexDirection: "row",
    gap: Spacing[3],
    alignItems: "center",
  },
  liveAlertDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: LiquidColors.gold,
  },
  liveAlertTitle: {
    fontSize: Typography.size.md,
    fontFamily: FontFamilies.bodyBold,
    color: LiquidColors.ink,
    marginBottom: 2,
  },
  liveAlertText: {
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyRegular,
    color: LiquidColors.muted,
  },
  liveAlertActions: { alignItems: "center", gap: Spacing[2] },
  liveAlertBtn: {
    backgroundColor: LiquidColors.gold,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    ...LiquidShadows.goldGlow,
  },
  liveAlertBtnText: { color: LiquidColors.forest, fontFamily: FontFamilies.bodyBold, fontSize: Typography.size.sm },
  liveAlertClose: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    backgroundColor: LiquidColors.creamDark,
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  liveAlertCloseText: { color: LiquidColors.muted, fontFamily: FontFamilies.bodyBold, fontSize: Typography.size.sm },

  /* ── Hero */
  heroCard: { marginBottom: Spacing[4] },
  heroTop: { flexDirection: "row", alignItems: "flex-start", marginBottom: Spacing[4] },
  heroGreeting: {
    color: LiquidColors.goldLight,
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyMedium,
    marginBottom: 2,
  },
  heroName: {
    color: LiquidColors.cream,
    fontSize: Typography.size['6xl'],
    fontFamily: FontFamilies.displayBold,
    letterSpacing: -0.5,
    marginBottom: Spacing[2],
  },
  heroSubtitle: {
    color: LiquidColors.muted,
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyRegular,
    lineHeight: Typography.size.sm * 1.6,
    maxWidth: 200,
  },

  pillsRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing[2], marginBottom: Spacing[3] },
  locationPill: {
    backgroundColor: LiquidColors.glass,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[1] + 2,
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
  },
  statusPill: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[1] + 2,
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
  },
  pillAvailable: { backgroundColor: "rgba(39,174,96,0.2)" },
  pillUnavailable: { backgroundColor: LiquidColors.glass },
  pillText: { color: LiquidColors.cream, fontSize: Typography.size.xs, fontFamily: FontFamilies.bodyBold },

  ratingRow: { flexDirection: "row", alignItems: "center", gap: Spacing[2], marginBottom: Spacing[3] },
  ratingBox: { flexDirection: "row", alignItems: "center", gap: Spacing[1] },
  ratingStars: { color: LiquidColors.gold, fontSize: Typography.size.sm },
  ratingValue: { color: LiquidColors.goldLight, fontSize: Typography.size.sm, fontFamily: FontFamilies.bodyBold },

  tarifBox: {
    backgroundColor: "rgba(10,61,46,0.4)",
    borderRadius: Radius.lg,
    padding: Spacing[3],
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
  },
  tarifLabel: { color: LiquidColors.muted, fontSize: Typography.size.xs, fontFamily: FontFamilies.bodySemiBold, marginBottom: 2 },
  tarifValue: { color: LiquidColors.cream, fontSize: Typography.size['3xl'], fontFamily: FontFamilies.displayBold },

  /* ── Stats */
  statsRow: {
    flexDirection: "row",
    gap: Spacing[3],
    marginBottom: Spacing[3],
  },
  statCard: {
    flex: 1,
    backgroundColor: LiquidColors.cream,
    borderRadius: Radius.xl,
    padding: Spacing[4],
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    overflow: "hidden",
    ...LiquidShadows.card,
  },
  statValue: {
    fontSize: Typography.size['6xl'],
    fontFamily: FontFamilies.displayBold,
    color: LiquidColors.ink,
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    color: LiquidColors.muted,
    letterSpacing: 0.5,
  },
  statAccent: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },

  /* ── Profile alert */
  profileAlert: {
    backgroundColor: "rgba(196,152,42,0.08)",
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    padding: Spacing[4],
    marginBottom: Spacing[3],
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing[3],
  },
  alertIcon: { fontSize: 24 },
  alertTitle: { fontSize: Typography.size.md, fontFamily: FontFamilies.bodyBold, color: LiquidColors.ink, marginBottom: 2 },
  alertText: { fontSize: Typography.size.sm, fontFamily: FontFamilies.bodyRegular, color: LiquidColors.muted, lineHeight: Typography.size.sm * 1.5 },
  alertBtn: {
    backgroundColor: LiquidColors.gold,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
  },
  alertBtnText: { color: LiquidColors.forest, fontFamily: FontFamilies.bodyBold, fontSize: Typography.size.sm },

  /* ── Plan card */
  planCard: {
    backgroundColor: LiquidColors.cream,
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    padding: Spacing[5],
    marginBottom: Spacing[5],
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    ...LiquidShadows.card,
  },
  planOverline: {
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    color: LiquidColors.gold,
    letterSpacing: 2,
    marginBottom: 2,
  },
  planName: {
    fontSize: Typography.size['3xl'],
    fontFamily: FontFamilies.displayBold,
    color: LiquidColors.ink,
    letterSpacing: -0.3,
    textTransform: "capitalize",
  },
  planBadge: {
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyMedium,
    color: LiquidColors.muted,
    marginTop: 2,
  },
  planBtn: {
    backgroundColor: LiquidColors.forest,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
  },
  planBtnText: { color: LiquidColors.cream, fontFamily: FontFamilies.bodyBold, fontSize: Typography.size.sm },

  /* ── Section headers */
  sectionHeader: {
    marginBottom: Spacing[4],
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  sectionOverline: {
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    color: LiquidColors.gold,
    letterSpacing: 2,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: Typography.size['5xl'],
    fontFamily: FontFamilies.displayBold,
    color: LiquidColors.ink,
    letterSpacing: -0.3,
  },
  sectionRule: { width: 24, height: 2, backgroundColor: LiquidColors.gold, borderRadius: 1, marginTop: 4 },
  sectionLink: {
    color: LiquidColors.primary,
    fontFamily: FontFamilies.bodyBold,
    fontSize: Typography.size.sm,
    marginBottom: 4,
  },

  /* ── Mission cards */
  missionCard: {
    backgroundColor: LiquidColors.cream,
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    padding: Spacing[5],
    marginBottom: Spacing[3],
    ...LiquidShadows.card,
  },
  missionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing[3],
  },
  missionTitle: {
    fontSize: Typography.size.xl,
    fontFamily: FontFamilies.displayBold,
    color: LiquidColors.ink,
  },
  missionDesc: {
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyRegular,
    color: LiquidColors.ink,
    lineHeight: Typography.size.sm * 1.6,
    marginBottom: Spacing[2],
  },
  missionMeta: {
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyMedium,
    color: LiquidColors.muted,
    marginBottom: Spacing[1],
  },
  expressTag: {
    marginTop: Spacing[2],
    color: LiquidColors.gold,
    fontFamily: FontFamilies.bodyBold,
    fontSize: Typography.size.sm,
    marginBottom: Spacing[3],
  },
  missionBtn: {
    marginTop: Spacing[3],
    borderRadius: Radius.lg,
    backgroundColor: LiquidColors.primary,
    paddingVertical: Spacing[3],
    alignItems: "center",
  },
  missionBtnText: {
    color: LiquidColors.cream,
    fontFamily: FontFamilies.bodyBold,
    fontSize: Typography.size.sm,
  },
});
