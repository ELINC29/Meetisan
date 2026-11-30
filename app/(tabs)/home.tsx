import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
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

const villes = [
  "Toutes",
  "Abidjan",
  "Bouaké",
  "Yamoussoukro",
  "Daloa",
  "San-Pédro",
  "Korhogo",
  "Man",
  "Gagnoa",
];

const quartiersParVille: Record<string, string[]> = {
  Abidjan: [
    "Tous",
    "Cocody",
    "Plateau",
    "Marcory",
    "Yopougon",
    "Abobo",
    "Adjamé",
    "Koumassi",
    "Port-Bouët",
    "Treichville",
    "Attécoubé",
    "Angré",
    "2 Plateaux",
    "Riviera",
    "Bingerville",
    "Songon",
  ],
  Bouaké: ["Tous", "Belleville", "Air France", "N'Gattakro", "Sokoura"],
  Yamoussoukro: ["Tous", "Centre", "Dioulakro", "Morofé", "Habitat"],
  Daloa: ["Tous", "Centre", "Lobia", "Orly", "Tazibouo"],
  "San-Pédro": ["Tous", "Centre", "Bardo", "Cité", "Palmeraie"],
  Korhogo: ["Tous", "Centre", "Koko", "Sorokarta"],
  Man: ["Tous", "Centre", "Libreville", "Domoraud"],
  Gagnoa: ["Tous", "Centre", "Dioulabougou", "Gnagbodougnoa"],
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
  return cat?.name || "Catégorie";
}

function getVerificationLabel(status?: string | null, isVerified?: boolean | null) {
  if (isVerified || status === "verified") return "✅ Vérifié";
  if (status === "pending") return "⏳ En attente";
  if (status === "rejected") return "❌ Refusé";
  return "📄 Profil simple";
}

function getInitials(name?: string | null) {
  if (!name) return "AR";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}

function getCategoryEmoji(index: number) {
  if (index === 0) return "🏗️";
  if (index === 1) return "🔧";
  if (index === 2) return "💅";
  if (index === 3) return "🍽️";
  return "🧰";
}

export default function ClientHomePage() {
  const router = useRouter();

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

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, city, quartier")
      .eq("id", user.id)
      .maybeSingle();

    if (!error && data) {
      setClient(data);
    }
  };

  const loadArtisans = async () => {
    const { data, error } = await supabase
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
        subcategories (
          name,
          categories (
            name
          )
        )
      `)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;
    setArtisans((data as Artisan[]) || []);
  };

  const loadAll = async () => {
    try {
      await Promise.all([loadClientProfile(), loadArtisans()]);
    } catch (error) {
      console.error("Erreur chargement home client:", error);
      setError("Impossible de charger les artisans. Réessaie.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    setError(null);
    await loadAll();
  };

  const reload = async () => {
    setLoading(true);
    setError(null);
    await loadAll();
  };

  const quartiersDisponibles = useMemo(() => {
    if (ville === "Toutes") return ["Tous"];
    return quartiersParVille[ville] || ["Tous"];
  }, [ville]);

  const metiersDisponibles = useMemo(() => {
    const setMetiers = new Set<string>();
    artisans.forEach((artisan) => {
      const nom = getSubcategoryName(artisan);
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
        artisan.address_precision?.toLowerCase().includes(search.toLowerCase()) ||
        artisan.bio?.toLowerCase().includes(search.toLowerCase()) ||
        subcategoryName.toLowerCase().includes(search.toLowerCase()) ||
        categoryName.toLowerCase().includes(search.toLowerCase());

      const matchVille =
        ville === "Toutes" ||
        artisan.city?.toLowerCase() === ville.toLowerCase();

      const matchQuartier =
        quartier === "Tous" ||
        artisan.quartier?.toLowerCase() === quartier.toLowerCase();

      const matchMetier =
        metier === "Tous" ||
        subcategoryName.toLowerCase() === metier.toLowerCase();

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

    artisans.forEach((artisan) => {
      const category = getCategoryName(artisan);
      map.set(category, (map.get(category) || 0) + 1);
    });

    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .slice(0, 4);
  }, [artisans]);

  const handleContact = async (phone?: string | null) => {
    if (!phone) return;

    const cleaned = phone.replace(/\s/g, "");
    const whatsappUrl = `https://wa.me/225${cleaned}`;

    const supported = await Linking.canOpenURL(whatsappUrl);
    if (supported) {
      await Linking.openURL(whatsappUrl);
      return;
    }

    const telUrl = `tel:${cleaned}`;
    await Linking.openURL(telUrl);
  };

  const renderArtisan = ({ item }: { item: Artisan }) => {
    const subcategoryName = getSubcategoryName(item);
    const verificationLabel = getVerificationLabel(
      item.verification_status,
      item.is_verified
    );

    return (
      <TouchableOpacity
        style={styles.artisanCard}
        activeOpacity={0.95}
        onPress={() => router.push({ pathname: "/artisan/[id]", params: { id: item.id } })}
      >
        <View style={styles.artisanLeft}>
          {item.avatar_url ? (
            <Image source={{ uri: item.avatar_url }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarBox}>
              <Text style={styles.avatarLetters}>{getInitials(item.full_name)}</Text>
            </View>
          )}

          <View style={{ flex: 1 }}>
            <Text style={styles.artisanName}>{item.full_name || "Artisan"}</Text>
            <Text style={styles.artisanJob}>{subcategoryName}</Text>

            <Text style={styles.priceText}>
              💰 {item.base_price ? `${item.base_price} FCFA` : "Tarif non défini"}
            </Text>

            <Text
              style={[
                styles.availabilityText,
                { color: item.is_available ? "#16A34A" : "#9CA3AF" },
              ]}
            >
              {item.is_available ? "🟢 Disponible" : "⚪ Indisponible"}
            </Text>

            <View style={styles.ratingRow}>
              <Text style={styles.stars}>⭐⭐⭐⭐</Text>
              <Text style={styles.ratingValue}>
                {item.rating_avg ? Number(item.rating_avg).toFixed(1) : "Nouveau"}
              </Text>
              <Text style={styles.badgeMini}>{verificationLabel}</Text>
            </View>
          </View>
        </View>

        <View style={styles.distanceBox}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor: item.is_available ? "#12B76A" : "#D0D5DD",
              },
            ]}
          />
          <Text style={styles.locationText}>{item.quartier || "Zone"}</Text>
        </View>

        <View style={styles.bottomRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() =>
              router.push({
                pathname: "/artisan/[id]",
                params: { id: item.id },
              })
            }
          >
            <Text style={styles.secondaryBtnText}>Voir profil</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => handleContact(item.phone)}
          >
            <Text style={styles.primaryBtnText}>Contacter</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const clientName =
    client?.full_name && client.full_name.trim() !== ""
      ? client.full_name
      : "Bienvenue";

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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <>
            <View style={styles.topHero}>
              <View style={styles.topRow}>
                <View>
                  <Text style={styles.userLocation}>
                    📍 {client?.quartier || "Ta zone"}, {client?.city || "Abidjan"}
                  </Text>
                  <Text style={styles.helloText}>{getGreeting()} 👋</Text>
                  <Text style={styles.userName}>{clientName}</Text>
                  <Text style={styles.questionText}>
                    Quel artisan cherches-tu aujourd’hui ?
                  </Text>
                </View>

                <TouchableOpacity style={styles.notifyBtn}>
                  <Text style={styles.notifyIcon}>🔔</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.searchBar}>
                <Text style={styles.searchBarIcon}>🔎</Text>
                <TextInput
                  style={styles.searchBarInput}
                  placeholder="Plombier, mécanicien, coiffeuse..."
                  placeholderTextColor="#B4AAA4"
                  value={search}
                  onChangeText={setSearch}
                />
                <TouchableOpacity
                  style={styles.filterBtn}
                  onPress={() => setShowFilters((prev) => !prev)}
                >
                  <Text style={styles.filterBtnText}>Filtres</Text>
                </TouchableOpacity>
              </View>
            </View>

            {showFilters && (
              <View style={styles.filtersPanel}>
                <Text style={styles.panelTitle}>Ville</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {villes.map((v) => (
                    <TouchableOpacity
                      key={v}
                      style={[styles.chip, ville === v && styles.chipActive]}
                      onPress={() => {
                        setVille(v);
                        setQuartier("Tous");
                      }}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          ville === v && styles.chipTextActive,
                        ]}
                      >
                        {v}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={[styles.panelTitle, { marginTop: 14 }]}>Quartier</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {quartiersDisponibles.map((q) => (
                    <TouchableOpacity
                      key={q}
                      style={[styles.chip, quartier === q && styles.chipActive]}
                      onPress={() => setQuartier(q)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          quartier === q && styles.chipTextActive,
                        ]}
                      >
                        {q}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={[styles.panelTitle, { marginTop: 14 }]}>Métier</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {metiersDisponibles.map((m) => (
                    <TouchableOpacity
                      key={m}
                      style={[styles.chip, metier === m && styles.chipActive]}
                      onPress={() => setMetier(m)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          metier === m && styles.chipTextActive,
                        ]}
                      >
                        {m}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <View style={styles.urgentCard}>
              <View>
                <Text style={styles.urgentMini}>⚡ INTERVENTION EXPRESS</Text>
                <Text style={styles.urgentTitle}>Besoin urgent ?</Text>
                <Text style={styles.urgentSub}>
                  Trouve un artisan disponible rapidement près de toi
                </Text>
              </View>

              <TouchableOpacity style={styles.urgentBtn}>
                <Text style={styles.urgentBtnText}>Trouver →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeaderTitle}>Catégories</Text>
              <TouchableOpacity>
                <Text style={styles.sectionHeaderLink}>Voir tout →</Text>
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
                      <Text style={styles.categoryEmoji}>
                        {getCategoryEmoji(index)}
                      </Text>
                    </View>
                    <Text style={styles.categoryName}>{cat.name}</Text>
                    <Text style={styles.categoryCount}>{cat.count} dispo.</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeaderTitle}>⭐ Top Artisans</Text>
              <TouchableOpacity>
                <Text style={styles.sectionHeaderLink}>Voir tout →</Text>
              </TouchableOpacity>
            </View>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="large" color="#F35B04" />
              <Text style={styles.emptyText}>Chargement des artisans...</Text>
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyEmoji}>🔍</Text>
              <Text style={styles.emptyTitle}>Aucun artisan trouvé</Text>
              <Text style={styles.emptyText}>
                Essaie un autre filtre ou un autre mot-clé.
              </Text>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F6F1EA",
  },
  container: {
    paddingBottom: 30,
  },
  topHero: {
    backgroundColor: "#F35B04",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 18,
  },
  userLocation: {
    color: "#FFE2D1",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  helloText: {
    color: "white",
    fontSize: 18,
    fontWeight: "700",
  },
  userName: {
    color: "white",
    fontSize: 32,
    fontWeight: "900",
    marginBottom: 6,
  },
  questionText: {
    color: "#FFE2D1",
    fontSize: 15,
    fontWeight: "600",
    maxWidth: 260,
    lineHeight: 22,
  },
  notifyBtn: {
    backgroundColor: "#F97B36",
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  notifyIcon: {
    fontSize: 24,
  },
  searchBar: {
    backgroundColor: "white",
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  searchBarIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 15,
    color: "#1C1412",
  },
  filterBtn: {
    backgroundColor: "#F35B04",
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  filterBtnText: {
    color: "white",
    fontWeight: "800",
    fontSize: 14,
  },
  filtersPanel: {
    backgroundColor: "white",
    marginHorizontal: 18,
    marginTop: 16,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E8D9CF",
    padding: 16,
  },
  panelTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1C1412",
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#FFFDFC",
    borderWidth: 1.4,
    borderColor: "#E7D8CF",
    marginRight: 10,
  },
  chipActive: {
    backgroundColor: "#F35B04",
    borderColor: "#F35B04",
  },
  chipText: {
    color: "#6F625C",
    fontWeight: "700",
    fontSize: 13,
  },
  chipTextActive: {
    color: "white",
  },
  urgentCard: {
    backgroundColor: "#230900",
    marginHorizontal: 18,
    marginTop: 18,
    borderRadius: 26,
    padding: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  urgentMini: {
    color: "#FFB15E",
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 2,
    marginBottom: 8,
  },
  urgentTitle: {
    color: "white",
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 4,
  },
  urgentSub: {
    color: "#CDB8AE",
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 190,
  },
  urgentBtn: {
    backgroundColor: "#F35B04",
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  urgentBtnText: {
    color: "white",
    fontWeight: "900",
    fontSize: 14,
  },
  sectionHeader: {
    marginTop: 22,
    marginBottom: 12,
    paddingHorizontal: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionHeaderTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1C1412",
  },
  sectionHeaderLink: {
    color: "#F35B04",
    fontWeight: "900",
    fontSize: 14,
  },
  categoriesRow: {
    paddingHorizontal: 18,
    paddingBottom: 4,
  },
  categoryCard: {
    width: 146,
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E8D9CF",
    padding: 16,
    marginRight: 14,
    alignItems: "flex-start",
  },
  categoryIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#F5F0EA",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  categoryEmoji: {
    fontSize: 26,
  },
  categoryName: {
    color: "#1C1412",
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 6,
  },
  categoryCount: {
    color: "#92847D",
    fontSize: 13,
    fontWeight: "700",
  },
  artisanCard: {
    backgroundColor: "white",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 16,
    marginHorizontal: 18,
    marginBottom: 14,
  },
  artisanLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  avatarBox: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: "#EAEAFB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  avatarLetters: {
    fontSize: 24,
    fontWeight: "900",
    color: "#3461E2",
  },
  avatarImage: {
    width: 74,
    height: 74,
    borderRadius: 22,
    marginRight: 14,
  },
  artisanName: {
    color: "#1C1412",
    fontSize: 19,
    fontWeight: "900",
    marginBottom: 2,
  },
  artisanJob: {
    color: "#3461E2",
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 6,
  },
  priceText: {
    color: "#1C1412",
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 6,
  },
  availabilityText: {
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 6,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  stars: {
    fontSize: 15,
  },
  ratingValue: {
    color: "#8E817A",
    fontSize: 14,
    fontWeight: "700",
  },
  badgeMini: {
    backgroundColor: "#EEF3FF",
    color: "#3461E2",
    fontSize: 12,
    fontWeight: "900",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
  distanceBox: {
    position: "absolute",
    right: 16,
    top: 20,
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  locationText: {
    color: "#8E817A",
    fontSize: 13,
    fontWeight: "800",
  },
  bottomRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    paddingVertical: 13,
    alignItems: "center",
    backgroundColor: "#FFFDFC",
  },
  secondaryBtnText: {
    color: "#3A2E2A",
    fontWeight: "900",
    fontSize: 14,
  },
  primaryBtn: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "#F35B04",
    paddingVertical: 13,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "white",
    fontWeight: "900",
    fontSize: 14,
  },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyEmoji: {
    fontSize: 42,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 6,
  },
  emptyText: {
    textAlign: "center",
    fontSize: 14,
    color: "#8F837D",
    lineHeight: 20,
    maxWidth: 280,
  },
});