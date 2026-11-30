import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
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
import { getArtisanPublicProfile } from "../../src/lib/reviews";
import type { ArtisanPublicProfile } from "../../src/types/reviews";
import { CRITERION_LABELS } from "../../src/types/reviews";

type CategoryRelation = {
  name?: string | null;
};

type SubcategoryRelation = {
  name?: string | null;
  categories?: CategoryRelation | CategoryRelation[] | null;
};

type Artisan = {
  id: string;
  user_id: string;
  full_name: string | null;
  phone: string | null;
  city: string | null;
  quartier: string | null;
  address_precision: string | null;
  bio: string | null;
  rating_avg: number | null;
  is_verified: boolean | null;
  verification_status: string | null;
  created_at?: string | null;
  avatar_url: string | null;
  is_available: boolean | null;
  base_price: number | null;
  plan: string | null;
  badge: string | null;
  jobs_count: number | null;
  subcategories?: SubcategoryRelation | SubcategoryRelation[] | null;
};

function firstOrNull<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function getSubcategoryName(artisan: Artisan): string {
  const sub = firstOrNull(artisan.subcategories);
  return sub?.name || "Métier non défini";
}

function getCategoryName(artisan: Artisan): string {
  const sub = firstOrNull(artisan.subcategories);
  const cat = firstOrNull(sub?.categories);
  return cat?.name || "Catégorie non définie";
}

function getInitials(name?: string | null) {
  if (!name) return "AR";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function getVerificationLabel(
  status?: string | null,
  isVerified?: boolean | null
) {
  if (isVerified || status === "verified") return "✅ Vérifié";
  if (status === "pending") return "⏳ Vérification en attente";
  if (status === "rejected") return "❌ Non vérifié";
  return "📄 Profil simple";
}

export default function ArtisanDetailPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const artisanId = typeof params.id === "string" ? params.id : "";

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [artisan, setArtisan] = useState<Artisan | null>(null);
  const [reputation, setReputation] = useState<ArtisanPublicProfile | null>(null);

  const loadArtisan = async () => {
    if (!artisanId) {
      setLoading(false);
      return;
    }

    try {
      const [{ data, error: dbError }, rep] = await Promise.all([
        supabase
          .from("artisans")
          .select(`
            id,
            user_id,
            full_name,
            phone,
            city,
            quartier,
            address_precision,
            bio,
            rating_avg,
            is_verified,
            verification_status,
            created_at,
            avatar_url,
            is_available,
            base_price,
            plan,
            badge,
            jobs_count,
            subcategories (
              name,
              categories (
                name
              )
            )
          `)
          .eq("id", artisanId)
          .maybeSingle(),
        getArtisanPublicProfile(artisanId),
      ]);

      if (dbError) throw dbError;
      setArtisan((data as Artisan) || null);
      setReputation(rep);
    } catch (err) {
      console.error("Erreur détail artisan:", err);
      setError("Impossible de charger ce profil. Réessaie.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadArtisan();
  }, [artisanId]);

  const onRefresh = async () => {
    setRefreshing(true);
    setError(null);
    await loadArtisan();
  };

  const reload = async () => {
    setLoading(true);
    setError(null);
    await loadArtisan();
  };

  const subcategoryName = useMemo(
    () => (artisan ? getSubcategoryName(artisan) : ""),
    [artisan]
  );

  const categoryName = useMemo(
    () => (artisan ? getCategoryName(artisan) : ""),
    [artisan]
  );

  const verificationLabel = useMemo(
    () =>
      artisan
        ? getVerificationLabel(artisan.verification_status, artisan.is_verified)
        : "",
    [artisan]
  );

  const handleWhatsapp = async () => {
    if (!artisan?.phone) return;

    const cleaned = artisan.phone.replace(/\s/g, "");
    const whatsappUrl = `https://wa.me/225${cleaned}`;

    const supported = await Linking.canOpenURL(whatsappUrl);
    if (supported) {
      await Linking.openURL(whatsappUrl);
      return;
    }

    const telUrl = `tel:${cleaned}`;
    await Linking.openURL(telUrl);
  };

  const handleCall = async () => {
    if (!artisan?.phone) return;
    const cleaned = artisan.phone.replace(/\s/g, "");
    await Linking.openURL(`tel:${cleaned}`);
  };

  const handleBooking = () => {
    if (!artisan?.id) return;

    router.push({
      pathname: "/booking/create",
      params: { artisanId: artisan.id },
    });
  };

  const handleChat = () => {
    if (!artisan?.id) return;

    router.push({
      pathname: "/chat/[artisanId]",
      params: { artisanId: artisan.id },
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#E85D1F" />
          <Text style={styles.loadingText}>Chargement du profil...</Text>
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

  if (!artisan) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>👷</Text>
          <Text style={styles.emptyTitle}>Artisan introuvable</Text>
          <TouchableOpacity
            style={styles.backPrimaryBtn}
            onPress={() => router.back()}
          >
            <Text style={styles.backPrimaryBtnText}>Retour</Text>
          </TouchableOpacity>
        </View>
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
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Détail artisan</Text>
          <View style={{ width: 42 }} />
        </View>

        <View style={styles.heroCard}>
          <View style={styles.avatarWrap}>
            {artisan.avatar_url ? (
              <Image
                source={{ uri: artisan.avatar_url }}
                style={styles.avatarImage}
              />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarFallbackText}>
                  {getInitials(artisan.full_name)}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.name}>{artisan.full_name || "Artisan"}</Text>
          <Text style={styles.job}>{subcategoryName}</Text>
          <Text style={styles.category}>{categoryName}</Text>

          <View style={styles.badgesRow}>
            <Text
              style={[
                styles.badge,
                artisan.is_available
                  ? styles.badgeAvailable
                  : styles.badgeUnavailable,
              ]}
            >
              {artisan.is_available ? "🟢 Disponible" : "⚪ Indisponible"}
            </Text>

            <Text style={styles.badgeNeutral}>{verificationLabel}</Text>
          </View>

          <View style={styles.priceBox}>
            <Text style={styles.priceLabel}>Tarif de base</Text>
            <Text style={styles.priceValue}>
              {artisan.base_price ? `${artisan.base_price} FCFA` : "Non défini"}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {artisan.rating_avg
                ? Number(artisan.rating_avg).toFixed(1)
                : "-"}
            </Text>
            <Text style={styles.statLabel}>Note</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statValue}>{artisan.jobs_count || 0}</Text>
            <Text style={styles.statLabel}>Missions</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statValue}>{artisan.badge || "Nouveau"}</Text>
            <Text style={styles.statLabel}>Badge</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📍 Localisation</Text>
          <Text style={styles.infoValue}>
            {artisan.quartier || "Quartier non défini"},{" "}
            {artisan.city || "Ville non définie"}
          </Text>
          {!!artisan.address_precision && (
            <Text style={styles.infoSub}>{artisan.address_precision}</Text>
          )}
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📞 Téléphone</Text>
          <Text style={styles.infoValue}>
            {artisan.phone || "Non renseigné"}
          </Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📝 À propos</Text>
          <Text style={styles.infoValue}>
            {artisan.bio && artisan.bio.trim() !== ""
              ? artisan.bio
              : "Aucune description pour le moment."}
          </Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>💼 Formule</Text>
          <Text style={styles.infoValue}>{artisan.plan || "starter"}</Text>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.secondaryBtn} onPress={handleCall}>
            <Text style={styles.secondaryBtnText}>Appeler</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleWhatsapp}>
            <Text style={styles.primaryBtnText}>WhatsApp</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.chatBtn} onPress={handleChat}>
          <Text style={styles.chatBtnText}>Ouvrir le chat</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.missionBtn} onPress={handleBooking}>
          <Text style={styles.missionBtnText}>Demander une mission</Text>
        </TouchableOpacity>

        {/* Section réputation enrichie */}
        {reputation && (
          <>
            {/* Badges */}
            {reputation.badges && reputation.badges.length > 0 && (
              <View style={styles.reputationCard}>
                <Text style={styles.reputationTitle}>Badges professionnels</Text>
                <View style={styles.badgesWrap}>
                  {reputation.badges.map(b => (
                    <View key={b.badge_code} style={styles.badgeChip}>
                      <Text style={styles.badgeChipIcon}>{b.icon}</Text>
                      <Text style={styles.badgeChipLabel}>{b.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Métriques réputation */}
            {reputation.reviews_count > 0 && (
              <View style={styles.reputationCard}>
                <Text style={styles.reputationTitle}>Réputation</Text>
                <View style={styles.reputMetrics}>
                  <ReputMetric
                    icon="⭐"
                    label="Note"
                    value={reputation.rating_avg !== null
                      ? reputation.rating_avg.toFixed(2) : '—'}
                  />
                  <ReputMetric icon="💬" label="Avis" value={String(reputation.reviews_count)} />
                  <ReputMetric icon="👍" label="Reco." value={`${reputation.recommendation_rate}%`} />
                </View>

                {/* Critères */}
                {Object.keys(reputation.criteria_avg ?? {}).length > 0 && (
                  <View style={styles.criteriaSection}>
                    {(Object.keys(CRITERION_LABELS) as Array<keyof typeof CRITERION_LABELS>).map(k => {
                      const score = reputation.criteria_avg?.[k];
                      if (!score) return null;
                      return (
                        <View key={k} style={styles.criterionRow}>
                          <Text style={styles.criterionLabel}>{CRITERION_LABELS[k]}</Text>
                          <View style={styles.barTrack}>
                            <View style={[styles.barFill, { width: `${((score / 5) * 100).toFixed(0)}%` as never }]} />
                          </View>
                          <Text style={styles.criterionScore}>{Number(score).toFixed(1)}</Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            {/* Avis récents */}
            {reputation.recent_reviews && reputation.recent_reviews.length > 0 && (
              <View style={styles.reputationCard}>
                <Text style={styles.reputationTitle}>Avis récents</Text>
                {reputation.recent_reviews.slice(0, 3).map(rev => (
                  <View key={rev.id} style={styles.reviewItem}>
                    <Text style={styles.reviewStars}>
                      {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                    </Text>
                    {rev.title ? <Text style={styles.reviewTitle}>{rev.title}</Text> : null}
                    {rev.body  ? <Text style={styles.reviewBody}>{rev.body}</Text> : null}
                    {rev.response ? (
                      <View style={styles.reviewResponse}>
                        <Text style={styles.reviewResponseLabel}>Réponse de l'artisan :</Text>
                        <Text style={styles.reviewResponseBody}>{rev.response.body}</Text>
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ReputMetric({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.reputMetricItem}>
      <Text style={styles.reputMetricIcon}>{icon}</Text>
      <Text style={styles.reputMetricValue}>{value}</Text>
      <Text style={styles.reputMetricLabel}>{label}</Text>
    </View>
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
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: "#7B6F6A",
    fontWeight: "600",
  },
  emptyEmoji: {
    fontSize: 42,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 14,
  },
  backPrimaryBtn: {
    backgroundColor: "#E85D1F",
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  backPrimaryBtnText: {
    color: "white",
    fontWeight: "800",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "white",
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: {
    fontSize: 18,
    fontWeight: "900",
    color: "#1C1412",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#1C1412",
  },
  heroCard: {
    backgroundColor: "white",
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 22,
    alignItems: "center",
    marginBottom: 16,
  },
  avatarWrap: {
    marginBottom: 14,
  },
  avatarImage: {
    width: 110,
    height: 110,
    borderRadius: 30,
  },
  avatarFallback: {
    width: 110,
    height: 110,
    borderRadius: 30,
    backgroundColor: "#EAEAFB",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarFallbackText: {
    fontSize: 34,
    fontWeight: "900",
    color: "#3461E2",
  },
  name: {
    fontSize: 28,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 4,
    textAlign: "center",
  },
  job: {
    fontSize: 16,
    fontWeight: "900",
    color: "#3461E2",
    marginBottom: 4,
  },
  category: {
    fontSize: 14,
    color: "#8F837D",
    fontWeight: "700",
    marginBottom: 12,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
    marginBottom: 14,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: "800",
    overflow: "hidden",
  },
  badgeAvailable: {
    backgroundColor: "#E9F9EE",
    color: "#15803D",
  },
  badgeUnavailable: {
    backgroundColor: "#F3F4F6",
    color: "#6B7280",
  },
  badgeNeutral: {
    backgroundColor: "#EEF3FF",
    color: "#3461E2",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    fontSize: 12,
    fontWeight: "800",
    overflow: "hidden",
  },
  priceBox: {
    width: "100%",
    backgroundColor: "#FFF4ED",
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
  },
  priceLabel: {
    color: "#9A6B54",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
  },
  priceValue: {
    color: "#E85D1F",
    fontSize: 24,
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
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 16,
    alignItems: "center",
  },
  statValue: {
    fontSize: 18,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 6,
    textAlign: "center",
  },
  statLabel: {
    fontSize: 12,
    color: "#8F837D",
    fontWeight: "700",
  },
  infoCard: {
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 12,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 8,
  },
  infoValue: {
    fontSize: 15,
    color: "#3A2E2A",
    lineHeight: 22,
    fontWeight: "600",
  },
  infoSub: {
    marginTop: 6,
    color: "#8F837D",
    fontSize: 13,
    lineHeight: 20,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    paddingVertical: 15,
    alignItems: "center",
    backgroundColor: "#FFFDFC",
  },
  secondaryBtnText: {
    color: "#3A2E2A",
    fontWeight: "900",
    fontSize: 15,
  },
  primaryBtn: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "#E85D1F",
    paddingVertical: 15,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "white",
    fontWeight: "900",
    fontSize: 15,
  },
  chatBtn: {
    marginTop: 12,
    backgroundColor: "#3461E2",
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: "center",
  },
  chatBtnText: {
    color: "white",
    fontWeight: "900",
    fontSize: 15,
  },
  missionBtn: {
    marginTop: 12,
    backgroundColor: "#1C0A00",
    borderRadius: 18,
    paddingVertical: 15,
    alignItems: "center",
  },
  missionBtnText: {
    color: "white",
    fontWeight: "900",
    fontSize: 15,
  },
  reputationCard: {
    marginTop: 16,
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
  },
  reputationTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 14,
  },
  badgesWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badgeChip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "#fff7ed", borderRadius: 20,
    paddingVertical: 6, paddingHorizontal: 12,
    borderWidth: 1, borderColor: "#fed7aa",
  },
  badgeChipIcon: { fontSize: 16 },
  badgeChipLabel: { fontSize: 12, fontWeight: "700", color: "#ea580c" },
  reputMetrics: { flexDirection: "row", justifyContent: "space-around", marginBottom: 14 },
  reputMetricItem: { alignItems: "center" },
  reputMetricIcon: { fontSize: 20, marginBottom: 4 },
  reputMetricValue: { fontSize: 20, fontWeight: "900", color: "#1C1412" },
  reputMetricLabel: { fontSize: 11, color: "#8F837D" },
  criteriaSection: { marginTop: 4 },
  criterionRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  criterionLabel: { width: 110, fontSize: 12, color: "#3A2E2A" },
  barTrack: { flex: 1, height: 6, backgroundColor: "#E7D8CF", borderRadius: 3, marginHorizontal: 8 },
  barFill: { height: 6, backgroundColor: "#E85D1F", borderRadius: 3 },
  criterionScore: { width: 28, fontSize: 12, fontWeight: "700", color: "#3A2E2A", textAlign: "right" },
  reviewItem: {
    borderBottomWidth: 1, borderBottomColor: "#F3EDE8", paddingVertical: 12,
  },
  reviewStars: { fontSize: 14, color: "#F59E0B", marginBottom: 4 },
  reviewTitle: { fontSize: 14, fontWeight: "700", color: "#1C1412", marginBottom: 4 },
  reviewBody: { fontSize: 13, color: "#3A2E2A", lineHeight: 18 },
  reviewResponse: {
    marginTop: 8, backgroundColor: "#F0FDF4", borderRadius: 8, padding: 10,
    borderLeftWidth: 3, borderLeftColor: "#16A34A",
  },
  reviewResponseLabel: { fontSize: 11, fontWeight: "700", color: "#16A34A", marginBottom: 4 },
  reviewResponseBody: { fontSize: 12, color: "#374151" },
});