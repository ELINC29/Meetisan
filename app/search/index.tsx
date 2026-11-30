import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { useLocation } from "../../src/hooks/useLocation";
import {
  ArtisanSearchResult,
  SearchFilters,
  addToSearchHistory,
  getSearchHistory,
  interpretQuery,
  searchArtisans,
} from "../../src/lib/search";

function ArtisanCard({
  artisan,
  onPress,
}: {
  artisan: ArtisanSearchResult;
  onPress: () => void;
}) {
  const initials = artisan.full_name
    ? artisan.full_name.trim().split(" ").map(p => p[0] ?? "").slice(0, 2).join("").toUpperCase()
    : "AR";

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.cardLeft}>
        {artisan.avatar_url ? (
          <Image source={{ uri: artisan.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        )}
        {artisan.is_available && <View style={styles.availableDot} />}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>
          {artisan.full_name ?? "Artisan"}
        </Text>
        <Text style={styles.cardCity} numberOfLines={1}>
          {[artisan.quartier, artisan.city].filter(Boolean).join(", ")}
        </Text>
        {artisan.rating_avg != null && (
          <Text style={styles.cardRating}>⭐ {artisan.rating_avg.toFixed(1)}</Text>
        )}
      </View>
      <View style={styles.cardRight}>
        {artisan.distance_km != null && (
          <Text style={styles.distance}>{artisan.distance_km.toFixed(1)} km</Text>
        )}
        {artisan.is_verified && (
          <Text style={styles.verified}>✅</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

export default function SearchScreen() {
  useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; city?: string }>();

  const [query, setQuery] = useState(params.q ?? "");
  const [city, setCity] = useState(params.city ?? "");
  const [results, setResults] = useState<ArtisanSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const { location } = useLocation({ requestOnMount: true });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    getSearchHistory().then(setHistory);
  }, []);

  const runSearch = useCallback(async (q: string, c: string, off: number, append = false) => {
    setIsLoading(true);
    setSearchError(null);

    const { suggestedCategories } = interpretQuery(q);

    const filters: SearchFilters = {
      query: q.trim() || undefined,
      city: c.trim() || undefined,
      lat: location?.latitude,
      lon: location?.longitude,
      radiusKm: location ? 50 : undefined,
      limit: 20,
      offset: off,
    };

    // Si la requête correspond à une catégorie, filtrer par celle-ci
    if (suggestedCategories.length === 1 && !q.trim()) {
      filters.subcategoryId = suggestedCategories[0];
    }

    const result = await searchArtisans(filters);
    setIsLoading(false);

    if (result.error) {
      setSearchError(result.error);
      return;
    }

    setResults(append ? prev => [...prev, ...result.artisans] : result.artisans);
    setHasMore(result.hasMore);
    setOffset(off + result.artisans.length);
  }, [location]);

  useEffect(() => {
    if (query.length >= 2 || city) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        setOffset(0);
        runSearch(query, city, 0, false);
      }, 400);
    } else {
      setResults([]);
      setHasMore(false);
    }
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, city, runSearch]);

  const handleSubmit = useCallback(async () => {
    Keyboard.dismiss();
    setShowHistory(false);
    if (query.trim()) {
      await addToSearchHistory(query.trim());
      const updated = await getSearchHistory();
      setHistory(updated);
    }
    setOffset(0);
    runSearch(query, city, 0, false);
  }, [query, city, runSearch]);

  const handleLoadMore = useCallback(() => {
    if (!isLoading && hasMore) {
      runSearch(query, city, offset, true);
    }
  }, [isLoading, hasMore, query, city, offset, runSearch]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Barre de recherche */}
      <View style={styles.searchBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>‹</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          placeholder="Plombier, électricien, peintre…"
          value={query}
          onChangeText={setQuery}
          onFocus={() => setShowHistory(true)}
          onBlur={() => setTimeout(() => setShowHistory(false), 200)}
          onSubmitEditing={handleSubmit}
          returnKeyType="search"
          autoFocus={!params.q}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery("")} style={styles.clearBtn}>
            <Text style={styles.clearBtnText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Historique */}
      {showHistory && history.length > 0 && (
        <View style={styles.historyContainer}>
          {history.map(item => (
            <TouchableOpacity
              key={item}
              style={styles.historyItem}
              onPress={() => { setQuery(item); setShowHistory(false); }}
            >
              <Text style={styles.historyText}>🕐 {item}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Résultats */}
      {searchError ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{searchError}</Text>
        </View>
      ) : results.length === 0 && !isLoading && (query.length >= 2 || city) ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>Aucun artisan trouvé</Text>
          <Text style={styles.emptyHint}>Essayez avec d&apos;autres mots-clés ou élargissez la zone.</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <ArtisanCard
              artisan={item}
              onPress={() => router.push(`/artisan/${item.id}` as never)}
            />
          )}
          contentContainerStyle={styles.list}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            isLoading ? <ActivityIndicator style={styles.loader} color="#E67E22" /> : null
          }
          ListEmptyComponent={
            isLoading ? <ActivityIndicator style={styles.loader} color="#E67E22" /> : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F0" },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
    gap: 8,
  },
  backBtn: { padding: 6 },
  backBtnText: { fontSize: 28, color: "#333", lineHeight: 32 },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#333",
    paddingVertical: 6,
  },
  clearBtn: { padding: 6 },
  clearBtnText: { fontSize: 14, color: "#999" },
  historyContainer: {
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  historyItem: { paddingHorizontal: 20, paddingVertical: 12 },
  historyText: { fontSize: 14, color: "#555" },
  list: { padding: 12, gap: 10 },
  card: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    gap: 12,
  },
  cardLeft: { position: "relative" },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarPlaceholder: {
    backgroundColor: "#E67E22",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 18 },
  availableDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#2ECC71",
    borderWidth: 2,
    borderColor: "#fff",
  },
  cardBody: { flex: 1, gap: 2 },
  cardName: { fontSize: 15, fontWeight: "600", color: "#222" },
  cardCity: { fontSize: 13, color: "#777" },
  cardRating: { fontSize: 13, color: "#F39C12" },
  cardRight: { alignItems: "flex-end", gap: 4 },
  distance: { fontSize: 12, color: "#999" },
  verified: { fontSize: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  errorText: { color: "#E74C3C", textAlign: "center" },
  emptyText: { fontSize: 16, fontWeight: "600", color: "#555", marginBottom: 8 },
  emptyHint: { fontSize: 14, color: "#888", textAlign: "center" },
  loader: { paddingVertical: 16 },
});
