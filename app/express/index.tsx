// LOT 10 — MEETISAN Express — Intervention d'urgence
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { useLocation } from "../../src/hooks/useLocation";
import { ArtisanSearchResult, searchArtisans } from "../../src/lib/search";
import { rankArtisans } from "../../src/lib/ranking";
import { TRADE_CATEGORIES } from "../../src/data/categories";

// Catégories prioritaires pour MEETISAN Express (urgences courantes)
const EXPRESS_CATEGORIES = [
  { id: "plomberie",    emoji: "🔧", label: "Plomberie",      description: "Fuite, bouchon, canalisation" },
  { id: "electricite",  emoji: "⚡", label: "Électricité",    description: "Panne, court-circuit, installation" },
  { id: "serrurerie",   emoji: "🔑", label: "Serrurerie",     description: "Porte bloquée, serrure cassée" },
  { id: "clim-froid",   emoji: "❄️", label: "Climatisation",  description: "Panne de clim ou de frigo" },
  { id: "electromenager","emoji": "🏠", label: "Électroménager", description: "Panne d'appareil ménager" },
  { id: "auto",         emoji: "🚗", label: "Mécanique auto", description: "Panne de voiture" },
];

export default function ExpressScreen() {
  useAuth();
  const router = useRouter();
  const { location, isFallback } = useLocation({ requestOnMount: true });

  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [artisans, setArtisans] = useState<ArtisanSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSelectCategory(catId: string) {
    setSelectedCat(catId);
    setIsLoading(true);

    const result = await searchArtisans({
      subcategoryId: catId,
      isAvailable: true,
      lat: location?.latitude,
      lon: location?.longitude,
      radiusKm: location && !isFallback ? 15 : 50,
      limit: 10,
    });

    const ranked = rankArtisans(result.artisans);
    setArtisans(ranked);
    setIsLoading(false);
  }

  const selectedCategory = EXPRESS_CATEGORIES.find(c => c.id === selectedCat);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>‹</Text>
        </TouchableOpacity>
        <View>
          <Text style={styles.title}>MEETISAN Express</Text>
          <Text style={styles.subtitle}>Artisan disponible maintenant</Text>
        </View>
      </View>

      {isFallback && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            📍 Localisation indisponible — résultats pour toute la ville
          </Text>
        </View>
      )}

      {/* Sélection de catégorie */}
      <View style={styles.catGrid}>
        {EXPRESS_CATEGORIES.map(cat => (
          <TouchableOpacity
            key={cat.id}
            style={[styles.catCard, selectedCat === cat.id && styles.catCardActive]}
            onPress={() => handleSelectCategory(cat.id)}
          >
            <Text style={styles.catEmoji}>{cat.emoji}</Text>
            <Text style={[styles.catLabel, selectedCat === cat.id && styles.catLabelActive]}>
              {cat.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Résultats */}
      {selectedCategory && (
        <View style={styles.resultsSection}>
          <Text style={styles.resultsTitle}>
            {selectedCategory.emoji} {selectedCategory.label} disponibles
          </Text>
          {isLoading ? (
            <ActivityIndicator color="#E67E22" style={styles.loader} />
          ) : artisans.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Aucun artisan disponible en ce moment</Text>
              <TouchableOpacity
                style={styles.searchFallback}
                onPress={() => router.push(`/search?q=${encodeURIComponent(selectedCategory.label)}` as never)}
              >
                <Text style={styles.searchFallbackText}>Voir tous les artisans →</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              data={artisans}
              keyExtractor={item => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hList}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.artisanCard}
                  onPress={() => router.push(`/artisan/${item.id}` as never)}
                >
                  {item.avatar_url ? (
                    <Image source={{ uri: item.avatar_url }} style={styles.artAvatar} />
                  ) : (
                    <View style={[styles.artAvatar, styles.artAvatarPlaceholder]}>
                      <Text style={styles.artAvatarText}>
                        {(item.full_name ?? "AR").slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.artName} numberOfLines={1}>{item.full_name}</Text>
                  {item.distance_km != null && (
                    <Text style={styles.artDist}>{item.distance_km.toFixed(1)} km</Text>
                  )}
                  {item.rating_avg != null && (
                    <Text style={styles.artRating}>⭐ {item.rating_avg.toFixed(1)}</Text>
                  )}
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: "#F5F5F0" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#EEE",
  },
  backBtn:      { padding: 4 },
  backBtnText:  { fontSize: 28, color: "#333", lineHeight: 32 },
  title:        { fontSize: 18, fontWeight: "700", color: "#E67E22" },
  subtitle:     { fontSize: 13, color: "#888" },
  banner: {
    backgroundColor: "#FFF3CD",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#FFE69C",
  },
  bannerText:   { fontSize: 13, color: "#856404" },
  catGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 12,
    gap: 10,
  },
  catCard: {
    width: "30%",
    aspectRatio: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 2,
    borderColor: "transparent",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  catCardActive: { borderColor: "#E67E22", backgroundColor: "#FFF5EE" },
  catEmoji:      { fontSize: 28 },
  catLabel:      { fontSize: 11, fontWeight: "600", color: "#555", textAlign: "center" },
  catLabelActive:{ color: "#E67E22" },
  resultsSection:{ paddingHorizontal: 16, paddingTop: 8 },
  resultsTitle:  { fontSize: 15, fontWeight: "600", color: "#333", marginBottom: 10 },
  loader:        { paddingVertical: 20 },
  empty:         { alignItems: "center", paddingVertical: 20 },
  emptyText:     { fontSize: 14, color: "#888", marginBottom: 10 },
  searchFallback:{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "#E67E22", borderRadius: 8 },
  searchFallbackText: { color: "#fff", fontWeight: "600" },
  hList:         { gap: 12, paddingBottom: 8 },
  artisanCard: {
    width: 110,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 10,
    alignItems: "center",
    gap: 4,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  artAvatar: { width: 56, height: 56, borderRadius: 28 },
  artAvatarPlaceholder: { backgroundColor: "#E67E22", alignItems: "center", justifyContent: "center" },
  artAvatarText:{ color: "#fff", fontWeight: "700", fontSize: 20 },
  artName: { fontSize: 12, fontWeight: "600", color: "#222", textAlign: "center" },
  artDist: { fontSize: 11, color: "#999" },
  artRating: { fontSize: 11, color: "#F39C12" },
});
