import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ErrorState from "../../src/components/ErrorState";
import { useAuth } from "../../src/hooks/useAuth";
import { getConversations } from "../../src/lib/messaging";
import { subscribeToConversations } from "../../src/lib/realtime";
import type { ConversationWithParticipants } from "../../src/types/messaging";
import type { RealtimeChannel } from "@supabase/supabase-js";

function formatDate(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60000) return "À l'instant";
  if (diff < 3600000) return `${Math.floor(diff / 60000)} min`;
  if (diff < 86400000) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
}

export default function ClientMessagesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const unsubRef = useRef<(() => void) | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationWithParticipants[]>([]);

  const load = async () => {
    try {
      const data = await getConversations("client");
      setConversations(data);
      setError(null);
    } catch (e) {
      setError("Impossible de charger les conversations.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();

    if (user?.id) {
      unsubRef.current = subscribeToConversations(user.id, "client", () => {
        load();
      });
    }

    return () => {
      unsubRef.current?.();
    };
  }, [user?.id]);

  const totalUnread = conversations.reduce((s, c) => s + c.unread_count_client, 0);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F35B04" />
          <Text style={styles.loadingText}>Chargement des conversations...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safe}>
        <ErrorState message={error} onRetry={() => { setLoading(true); load(); }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <FlatList
        data={conversations}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.pageTitle}>Messages</Text>
            <View style={styles.topCard}>
              <Text style={styles.topTitle}>Discussions actives</Text>
              <Text style={styles.topValue}>{conversations.length}</Text>
              {totalUnread > 0 && (
                <Text style={styles.topSub}>{totalUnread} non lu{totalUnread > 1 ? "s" : ""}</Text>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>💬</Text>
            <Text style={styles.emptyTitle}>Aucune conversation</Text>
            <Text style={styles.emptyText}>
              Tes discussions avec les artisans apparaîtront ici.
            </Text>
          </View>
        }
        renderItem={({ item: conv }) => {
          const artisanName = conv.artisan?.business_name ?? "Artisan";
          const unread = conv.unread_count_client;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push({ pathname: "/messages/[id]", params: { id: conv.id } })}
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{artisanName}</Text>
                  {conv.booking && (
                    <Text style={styles.cardMeta}>Réservation · {conv.booking.status}</Text>
                  )}
                </View>
                {unread > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{unread}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.previewText} numberOfLines={1}>
                {conv.last_message_preview ?? "Aucun message"}
              </Text>
              <Text style={styles.dateText}>{formatDate(conv.last_message_at)}</Text>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  container: { padding: 18, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 12, color: "#7B6F6A", fontWeight: "600" },
  pageTitle: { fontSize: 28, fontWeight: "900", color: "#1C1412", marginBottom: 18 },
  topCard: { backgroundColor: "#F35B04", borderRadius: 22, padding: 18, marginBottom: 16 },
  topTitle: { color: "#FFE3D4", fontSize: 13, fontWeight: "700", marginBottom: 6 },
  topValue: { color: "white", fontSize: 30, fontWeight: "900" },
  topSub: { color: "#FFF3EC", fontSize: 13, fontWeight: "700", marginTop: 4 },
  emptyCard: {
    backgroundColor: "white", borderRadius: 22, borderWidth: 1.5,
    borderColor: "#E7D8CF", padding: 24, alignItems: "center",
  },
  emptyEmoji: { fontSize: 40, marginBottom: 8 },
  emptyTitle: { fontSize: 20, fontWeight: "900", color: "#1C1412", marginBottom: 6 },
  emptyText: { textAlign: "center", color: "#8F837D", fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: "white", borderRadius: 22, borderWidth: 1.5,
    borderColor: "#E7D8CF", padding: 18, marginBottom: 12,
  },
  cardTop: { flexDirection: "row", gap: 10, alignItems: "flex-start", marginBottom: 8 },
  cardTitle: { fontSize: 17, fontWeight: "900", color: "#1C1412" },
  cardMeta: { color: "#8F837D", fontSize: 13, fontWeight: "700", marginTop: 4 },
  previewText: { color: "#3A2E2A", fontSize: 14, lineHeight: 20, marginBottom: 8 },
  dateText: { color: "#9B8E88", fontSize: 12, fontWeight: "700" },
  badge: {
    minWidth: 26, height: 26, borderRadius: 13, backgroundColor: "#E85D1F",
    alignItems: "center", justifyContent: "center", paddingHorizontal: 6,
  },
  badgeText: { color: "white", fontWeight: "900", fontSize: 12 },
});
