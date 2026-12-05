import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  VILLES_LEGACY as villes_import,
  QUARTIERS_PAR_VILLE_LEGACY as quartiers_import,
} from "../../src/data/geography";
import {
  FlatList,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ErrorState from "../../src/components/ErrorState";
import { supabase } from "../../src/lib/supabase";
import { LiquidColors, LiquidShadows, Radius, Spacing, Typography } from "../../src/design/tokens";
import { FontFamilies, useLiquidFonts } from "../../src/design/fonts";
import { ArtisanCard, HomeSkeletons, EmptyState } from "../../src/components/ui";
import { LiquidAvatar } from "../../src/design/components";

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
  subcategories?: SubcategoryRelation | SubcategoryRelation[] | null;
};

type ClientProfile = {
  id: string;
  full_name: string | null;
  city: string | null;
  quartier: string | null;
};

const villes = ["Toutes", ...villes_import];
const quartiersParVille: Record<string, string[]> = Object.fromEntries(
  Object.entries(quartiers_import).map(([k, v]) => [k, ["Tous", ...v]])
);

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
  return cat?.name || "Catégorie";
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}

const METIER_ICONS: Record<string, string> = {
  "Maçonnerie": "🏗️",
  "Plomberie": "🔧",
  "Électricité": "⚡",
  "Menuiserie": "🪚",
  "Peinture": "🎨",
  "Coiffure": "💇",
  "Beauté": "💆",
  "Cuisine": "👨‍🍳",
  "Mécanique": "🔩",
  "Froid": "❄️",
  "Téléphonie": "📱",
  "Vitrerie": "🪟",
  "Serrurerie": "🔑",
  "default": "🧰",
};

function getCategoryIcon(name: string) {
  return METIER_ICONS[name] ?? METIER_ICONS["default"];
}

export default function ClientHomePage() {
  const router = useRouter();
  useLiquidFonts();

  const [client, setClient] = useState<ClientProfile | null>(null);
  const [artisans, setArtisans] = useState<Artisan[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [ville, setVille] = useState("Toutes");
  const [quartier, setQuartier] = useState("Tous");
  const [metier, setMetier] = useState("Tous");
  const [showFilters, setShowFilters] = useState(false);

  const loadClientProfile = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, city, quartier")
      .eq("id", user.id)
      .maybeSingle();
    if (!profileError && data) setClient(data);
  };

  const loadArtisans = async () => {
    const { data, error: artisanError } = await supabase
      .from("artisans")
      .select(`
        id, user_id, full_name, phone, city, quartier, address_precision, bio,
        rating_avg, is_verified, verification_status, created_at, avatar_url,
        is_available, base_price,
        subcategories ( name, categories ( name ) )
      `)
      .order("created_at", { ascending: false })
      .limit(100);
    if (artisanError) throw artisanError;
    setArtisans((data as Artisan[]) || []);
  };

  const loadAll = async () => {
    try {
      await Promise.all([loadClientProfile(), loadArtisans()]);
    } catch (err) {
      console.error("Erreur chargement home client:", err);
      setError("Impossible de charger les artisans. Réessaie.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const onRefresh = async () => { setRefreshing(true); setError(null); await loadAll(); };
  const reload = async () => { setLoading(true); setError(null); await loadAll(); };

  const quartiersDisponibles = useMemo(() => {
    if (ville === "Toutes") return ["Tous"];
    return quartiersParVille[ville] || ["Tous"];
  }, [ville]);

  const metiersDisponibles = useMemo(() => {
    const setMetiers = new Set<string>();
    artisans.forEach((a) => {
      const nom = getSubcategoryName(a);
      if (nom && nom !== "Métier non défini") setMetiers.add(nom);
    });
    return ["Tous", ...Array.from(setMetiers).sort()];
  }, [artisans]);

  const filteredArtisans = useMemo(() => {
    return artisans.filter((artisan) => {
      const subcategoryName = getSubcategoryName(artisan);
      const categoryName = getCategoryName(artisan);
      const matchSearch =
        search.trim() === "" ||
        artisan.full_name?.toLowerCase().includes(search.toLowerCase()) ||
        artisan.city?.toLowerCase().includes(search.toLowerCase()) ||
        artisan.quartier?.toLowerCase().includes(search.toLowerCase()) ||
        artisan.bio?.toLowerCase().includes(search.toLowerCase()) ||
        subcategoryName.toLowerCase().includes(search.toLowerCase()) ||
        categoryName.toLowerCase().includes(search.toLowerCase());
      const matchVille = ville === "Toutes" || artisan.city?.toLowerCase() === ville.toLowerCase();
      const matchQuartier = quartier === "Tous" || artisan.quartier?.toLowerCase() === quartier.toLowerCase();
      const matchMetier = metier === "Tous" || subcategoryName.toLowerCase() === metier.toLowerCase();
      return matchSearch && matchVille && matchQuartier && matchMetier;
    });
  }, [artisans, search, ville, quartier, metier]);

  const topArtisans = useMemo(() => {
    return [...filteredArtisans]
      .sort((a, b) => (b.rating_avg || 0) - (a.rating_avg || 0))
      .slice(0, 6);
  }, [filteredArtisans]);

  const categoriesPreview = useMemo(() => {
    const map = new Map<string, number>();
    artisans.forEach((a) => {
      const category = getCategoryName(a);
      map.set(category, (map.get(category) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .slice(0, 8);
  }, [artisans]);

  const handleContact = async (phone?: string | null) => {
    if (!phone) return;
    const cleaned = phone.replace(/\s/g, "");
    const whatsappUrl = `https://wa.me/225${cleaned}`;
    const supported = await Linking.canOpenURL(whatsappUrl);
    if (supported) { await Linking.openURL(whatsappUrl); return; }
    await Linking.openURL(`tel:${cleaned}`);
  };

  const renderArtisan = ({ item }: { item: Artisan }) => (
    <ArtisanCard
      id={item.id}
      fullName={item.full_name ?? "Artisan"}
      metier={getSubcategoryName(item)}
      category={getCategoryName(item)}
      city={item.city ?? undefined}
      avatarUrl={item.avatar_url}
      rating={item.rating_avg ?? undefined}
      isVerified={item.is_verified ?? false}
      verificationStatus={item.verification_status ?? undefined}
      isAvailable={item.is_available ?? false}
      basePrice={item.base_price}
      onPress={() => router.push({ pathname: "/artisan/[id]", params: { id: item.id } })}
    />
  );

  const clientName = client?.full_name && client.full_name.trim() !== "" ? client.full_name : "Bienvenue";

  if (error) {
    return (
      <SafeAreaView edges={["top"]} style={styles.safe}>
        <ErrorState message={error} onRetry={reload} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <FlatList
        data={topArtisans}
        keyExtractor={(item) => item.id}
        renderItem={renderArtisan}
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={LiquidColors.gold}
            colors={[LiquidColors.gold]}
          />
        }
        ListHeaderComponent={
          <>
            {/* ── Hero Header */}
            <View style={styles.hero}>
              <View style={styles.heroTop}>
                <View style={styles.heroLeft}>
                  <Text style={styles.heroLocation}>
                    📍 {client?.quartier || "Ta zone"}, {client?.city || "Abidjan"}
                  </Text>
                  <Text style={styles.heroGreeting}>{getGreeting()}</Text>
                  <Text style={styles.heroName}>{clientName}</Text>
                  <Text style={styles.heroQuestion}>
                    Quel artisan cherches-tu aujourd'hui ?
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.notifBtn}
                  onPress={() => router.push("/notifications")}
                >
                  <LiquidAvatar name={client?.full_name} size="md" dark />
                </TouchableOpacity>
              </View>

              {/* Search bar */}
              <View style={styles.searchBar}>
                <Text style={styles.searchIcon}>🔎</Text>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Plombier, mécanicien, coiffeuse..."
                  placeholderTextColor={LiquidColors.mutedLight}
                  value={search}
                  onChangeText={setSearch}
                />
                <TouchableOpacity
                  style={[styles.filterBtn, showFilters && styles.filterBtnActive]}
                  onPress={() => setShowFilters((prev) => !prev)}
                >
                  <Text style={styles.filterBtnText}>Filtres</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* ── Filtres */}
            {showFilters ? (
              <View style={styles.filtersPanel}>
                <Text style={styles.filterPanelTitle}>Ville</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {villes.map((v) => (
                    <TouchableOpacity
                      key={v}
                      style={[styles.chip, ville === v && styles.chipActive]}
                      onPress={() => { setVille(v); setQuartier("Tous"); }}
                    >
                      <Text style={[styles.chipText, ville === v && styles.chipTextActive]}>{v}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={[styles.filterPanelTitle, { marginTop: Spacing[4] }]}>Quartier</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {quartiersDisponibles.map((q) => (
                    <TouchableOpacity
                      key={q}
                      style={[styles.chip, quartier === q && styles.chipActive]}
                      onPress={() => setQuartier(q)}
                    >
                      <Text style={[styles.chipText, quartier === q && styles.chipTextActive]}>{q}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={[styles.filterPanelTitle, { marginTop: Spacing[4] }]}>Métier</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {metiersDisponibles.map((m) => (
                    <TouchableOpacity
                      key={m}
                      style={[styles.chip, metier === m && styles.chipActive]}
                      onPress={() => setMetier(m)}
                    >
                      <Text style={[styles.chipText, metier === m && styles.chipTextActive]}>{m}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* ── Intervention express */}
            <View style={styles.expressCard}>
              <View style={styles.expressLeft}>
                <Text style={styles.expressOverline}>⚡ INTERVENTION EXPRESS</Text>
                <Text style={styles.expressTitle}>Besoin urgent ?</Text>
                <Text style={styles.expressSub}>
                  Trouve un artisan disponible{"\n"}rapidement près de toi
                </Text>
              </View>
              <TouchableOpacity
                style={styles.expressBtn}
                onPress={() => router.push("/express")}
              >
                <Text style={styles.expressBtnText}>Trouver →</Text>
              </TouchableOpacity>
            </View>

            {/* ── Nos métiers */}
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionOverline}>SERVICES</Text>
                <Text style={styles.sectionTitle}>Nos métiers</Text>
                <View style={styles.sectionRule} />
              </View>
              <TouchableOpacity onPress={() => router.push("/search/index")}>
                <Text style={styles.sectionLink}>Voir tout →</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoriesRow}
            >
              {categoriesPreview.length === 0 ? (
                <View style={styles.categoryCard}>
                  <View style={styles.categoryIconBox}>
                    <Text style={styles.categoryEmoji}>🧰</Text>
                  </View>
                  <Text style={styles.categoryName}>Services</Text>
                  <Text style={styles.categoryCount}>0 dispo.</Text>
                </View>
              ) : (
                categoriesPreview.map((cat, index) => (
                  <TouchableOpacity key={`${cat.name}-${index}`} style={styles.categoryCard}>
                    <View style={styles.categoryIconBox}>
                      <Text style={styles.categoryEmoji}>{getCategoryIcon(cat.name)}</Text>
                    </View>
                    <Text style={styles.categoryName}>{cat.name}</Text>
                    <Text style={styles.categoryCount}>{cat.count} dispo.</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            {/* ── Top Artisans header */}
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionOverline}>RECOMMANDÉS</Text>
                <Text style={styles.sectionTitle}>Top Artisans</Text>
                <View style={styles.sectionRule} />
              </View>
              <TouchableOpacity onPress={() => router.push("/search/index")}>
                <Text style={styles.sectionLink}>Voir tout →</Text>
              </TouchableOpacity>
            </View>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ paddingHorizontal: Spacing[5], paddingTop: Spacing[3] }}>
              <HomeSkeletons />
            </View>
          ) : (
            <EmptyState
              icon="🔍"
              title="Aucun artisan trouvé"
              description="Essaie un autre filtre ou un autre mot-clé."
              variant="compact"
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LiquidColors.creamDark },
  container: { paddingBottom: Spacing[8] },

  /* ── Hero */
  hero: {
    backgroundColor: LiquidColors.forest,
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[3],
    paddingBottom: Spacing[6],
    borderBottomLeftRadius: Radius['3xl'],
    borderBottomRightRadius: Radius['3xl'],
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing[5],
  },
  heroLeft: { flex: 1 },
  heroLocation: {
    color: LiquidColors.goldLight,
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    letterSpacing: 1,
    marginBottom: Spacing[2],
  },
  heroGreeting: {
    color: LiquidColors.muted,
    fontSize: Typography.size.md,
    fontFamily: FontFamilies.bodyRegular,
    marginBottom: 2,
  },
  heroName: {
    color: LiquidColors.cream,
    fontSize: Typography.size['7xl'],
    fontFamily: FontFamilies.displayBold,
    letterSpacing: -0.5,
    marginBottom: Spacing[2],
  },
  heroQuestion: {
    color: LiquidColors.mutedLight,
    fontSize: Typography.size.md,
    fontFamily: FontFamilies.bodyRegular,
    maxWidth: 260,
    lineHeight: Typography.size.md * 1.5,
  },
  notifBtn: {
    marginTop: 4,
    marginLeft: Spacing[3],
  },

  /* ── Search bar */
  searchBar: {
    backgroundColor: LiquidColors.creamOverlay,
    borderRadius: Radius['2xl'],
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2] + 2,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing[2],
  },
  searchIcon: { fontSize: 18 },
  searchInput: {
    flex: 1,
    fontSize: Typography.size.md,
    fontFamily: FontFamilies.bodyRegular,
    color: LiquidColors.ink,
    paddingVertical: 2,
  },
  filterBtn: {
    backgroundColor: LiquidColors.primary,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[2] + 2,
  },
  filterBtnActive: {
    backgroundColor: LiquidColors.gold,
  },
  filterBtnText: {
    color: LiquidColors.cream,
    fontFamily: FontFamilies.bodyBold,
    fontSize: Typography.size.sm,
  },

  /* ── Filters panel */
  filtersPanel: {
    backgroundColor: LiquidColors.cream,
    marginHorizontal: Spacing[4],
    marginTop: Spacing[4],
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    padding: Spacing[4],
    ...LiquidShadows.card,
  },
  filterPanelTitle: {
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    color: LiquidColors.ink,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: Spacing[2],
  },
  chip: {
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    borderRadius: Radius.full,
    backgroundColor: LiquidColors.creamDark,
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    marginRight: Spacing[2],
  },
  chipActive: {
    backgroundColor: LiquidColors.primary,
    borderColor: LiquidColors.primary,
  },
  chipText: {
    color: LiquidColors.muted,
    fontFamily: FontFamilies.bodySemiBold,
    fontSize: Typography.size.base,
  },
  chipTextActive: { color: LiquidColors.cream },

  /* ── Express card */
  expressCard: {
    backgroundColor: LiquidColors.forest,
    marginHorizontal: Spacing[4],
    marginTop: Spacing[5],
    borderRadius: Radius['2xl'],
    padding: Spacing[5],
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
    ...LiquidShadows.elevated,
  },
  expressLeft: { flex: 1 },
  expressOverline: {
    color: LiquidColors.gold,
    fontFamily: FontFamilies.bodyExtraBold,
    fontSize: Typography.size.xs,
    letterSpacing: 2,
    marginBottom: Spacing[2],
  },
  expressTitle: {
    color: LiquidColors.cream,
    fontSize: Typography.size['5xl'],
    fontFamily: FontFamilies.displayBold,
    letterSpacing: -0.3,
    marginBottom: Spacing[1],
  },
  expressSub: {
    color: LiquidColors.muted,
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyRegular,
    lineHeight: Typography.size.sm * 1.6,
    maxWidth: 180,
  },
  expressBtn: {
    backgroundColor: LiquidColors.gold,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    marginLeft: Spacing[3],
    ...LiquidShadows.goldGlow,
  },
  expressBtnText: {
    color: LiquidColors.forest,
    fontFamily: FontFamilies.bodyExtraBold,
    fontSize: Typography.size.sm,
  },

  /* ── Section headers */
  sectionHeader: {
    marginTop: Spacing[6],
    marginBottom: Spacing[4],
    paddingHorizontal: Spacing[4],
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  sectionOverline: {
    color: LiquidColors.gold,
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    letterSpacing: 2,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: Typography.size['6xl'],
    fontFamily: FontFamilies.displayBold,
    color: LiquidColors.ink,
    letterSpacing: -0.3,
  },
  sectionRule: {
    width: 28,
    height: 2,
    backgroundColor: LiquidColors.gold,
    borderRadius: 1,
    marginTop: 4,
  },
  sectionLink: {
    color: LiquidColors.primary,
    fontFamily: FontFamilies.bodyBold,
    fontSize: Typography.size.sm,
    marginBottom: 4,
  },

  /* ── Category cards */
  categoriesRow: {
    paddingHorizontal: Spacing[4],
    paddingBottom: 4,
  },
  categoryCard: {
    width: 136,
    backgroundColor: LiquidColors.cream,
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
    padding: Spacing[4],
    marginRight: Spacing[3],
    alignItems: "flex-start",
    ...LiquidShadows.card,
  },
  categoryIconBox: {
    width: 52,
    height: 52,
    borderRadius: Radius.lg,
    backgroundColor: LiquidColors.creamDark,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing[3],
    borderWidth: 1,
    borderColor: LiquidColors.goldBorder,
  },
  categoryEmoji: { fontSize: 24 },
  categoryName: {
    color: LiquidColors.ink,
    fontSize: Typography.size.md,
    fontFamily: FontFamilies.bodyBold,
    marginBottom: Spacing[1],
  },
  categoryCount: {
    color: LiquidColors.muted,
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyMedium,
  },
});
