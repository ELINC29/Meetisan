// LOT 11 — Écran Mes Favoris
import { useRouter } from "expo-router";
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { useFavorites } from "../../src/hooks/useFavorites";

export default function FavoritesScreen() {
  useAuth();
  const router = useRouter();
  const { favorites, isLoading, toggleFavorite } = useFavorites();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Mes favoris</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color="#E67E22" style={styles.loader} />
      ) : favorites.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>❤️</Text>
          <Text style={styles.emptyTitle}>Aucun favori</Text>
          <Text style={styles.emptyText}>Ajoutez des artisans à vos favoris pour les retrouver facilement.</Text>
          <TouchableOpacity style={styles.discoverBtn} onPress={() => router.push("/search" as never)}>
            <Text style={styles.discoverText}>Découvrir des artisans</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const a = item.artisan;
            if (!a) return null;
            const initials = (a.full_name ?? "AR").trim().split(" ").map(p => p[0] ?? "").slice(0, 2).join("").toUpperCase();
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => router.push(`/artisan/${a.id}` as never)}
              >
                <View style={styles.cardLeft}>
                  {a.avatar_url ? (
                    <Image source={{ uri: a.avatar_url }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarPlaceholder]}>
                      <Text style={styles.avatarText}>{initials}</Text>
                    </View>
                  )}
                  {a.is_available && <View style={styles.availableDot} />}
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.cardName}>{a.full_name ?? "Artisan"}</Text>
                  <Text style={styles.cardCity}>{[a.quartier, a.city].filter(Boolean).join(", ")}</Text>
                  {a.rating_avg != null && <Text style={styles.cardRating}>⭐ {a.rating_avg.toFixed(1)}</Text>}
                </View>
                <TouchableOpacity
                  style={styles.heartBtn}
                  onPress={() => toggleFavorite(a.id)}
                >
                  <Text style={styles.heartIcon}>❤️</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F0" },
  header: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#EEE",
  },
  backBtn: { padding: 4 },
  backBtnText: { fontSize: 28, color: "#333", lineHeight: 32 },
  title: { fontSize: 18, fontWeight: "700", color: "#222" },
  loader: { paddingVertical: 40 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#333" },
  emptyText: { fontSize: 14, color: "#888", textAlign: "center" },
  discoverBtn: { marginTop: 8, backgroundColor: "#E67E22", borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  discoverText: { color: "#fff", fontWeight: "600" },
  list: { padding: 12, gap: 10 },
  card: {
    flexDirection: "row", backgroundColor: "#fff", borderRadius: 12,
    padding: 14, alignItems: "center", gap: 12,
    shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  cardLeft: { position: "relative" },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarPlaceholder: { backgroundColor: "#E67E22", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 18 },
  availableDot: {
    position: "absolute", bottom: 2, right: 2,
    width: 12, height: 12, borderRadius: 6,
    backgroundColor: "#2ECC71", borderWidth: 2, borderColor: "#fff",
  },
  cardBody: { flex: 1, gap: 2 },
  cardName: { fontSize: 15, fontWeight: "600", color: "#222" },
  cardCity: { fontSize: 13, color: "#777" },
  cardRating: { fontSize: 13, color: "#F39C12" },
  heartBtn: { padding: 8 },
  heartIcon: { fontSize: 20 },
});
