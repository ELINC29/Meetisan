import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import { useAuth } from "../../src/hooks/useAuth";
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../src/lib/notifications";
import { subscribeToNotifications } from "../../src/lib/realtime";
import type { AppNotification } from "../../src/types/messaging";

function formatDate(value: string) {
  const d = new Date(value);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60000) return "À l'instant";
  if (diff < 3600000) return `${Math.floor(diff / 60000)} min`;
  if (diff < 86400000) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
}

const TYPE_ICONS: Record<AppNotification["type"], string> = {
  new_message: "💬",
  booking_update: "📋",
  reminder: "⏰",
  payment: "💳",
  system: "ℹ️",
  moderation: "🛡️",
};

export default function NotificationsPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const load = async () => {
    try {
      const [data, count] = await Promise.all([
        getNotifications(50),
        getUnreadCount(),
      ]);
      setNotifications(data);
      setUnreadCount(count);
    } catch {
      /* Silent */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();

    if (!user?.id) return;
    const unsub = subscribeToNotifications(user.id, (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((n) => n + 1);
    });
    return unsub;
  }, [user?.id]);

  const handlePress = async (notif: AppNotification) => {
    if (!notif.is_read) {
      await markNotificationRead(notif.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    if (notif.deep_link) {
      router.push(notif.deep_link as never);
    }
  };

  const handleMarkAllRead = async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F35B04" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <FlatList
        data={notifications}
        keyExtractor={(n) => n.id}
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.headerRow}>
              <Text style={styles.pageTitle}>Notifications</Text>
              {unreadCount > 0 && (
                <TouchableOpacity onPress={handleMarkAllRead} style={styles.markAllBtn}>
                  <Text style={styles.markAllText}>Tout lire</Text>
                </TouchableOpacity>
              )}
            </View>
            {unreadCount > 0 && (
              <View style={styles.badgeBanner}>
                <Text style={styles.badgeBannerText}>
                  {unreadCount} nouvelle{unreadCount > 1 ? "s" : ""} notification{unreadCount > 1 ? "s" : ""}
                </Text>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>🔔</Text>
            <Text style={styles.emptyTitle}>Aucune notification</Text>
            <Text style={styles.emptyText}>Tes alertes apparaîtront ici.</Text>
          </View>
        }
        renderItem={({ item: notif }) => (
          <TouchableOpacity
            style={[styles.card, !notif.is_read && styles.cardUnread]}
            onPress={() => handlePress(notif)}
          >
            <View style={styles.cardLeft}>
              <Text style={styles.cardIcon}>{TYPE_ICONS[notif.type] ?? "🔔"}</Text>
            </View>
            <View style={styles.cardBody}>
              <Text style={[styles.cardTitle, !notif.is_read && styles.cardTitleUnread]}>
                {notif.title}
              </Text>
              <Text style={styles.cardBody2} numberOfLines={2}>{notif.body}</Text>
              <Text style={styles.cardDate}>{formatDate(notif.created_at)}</Text>
            </View>
            {!notif.is_read && <View style={styles.dot} />}
          </TouchableOpacity>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  container: { padding: 18, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  pageTitle: { fontSize: 28, fontWeight: "900", color: "#1C1412" },
  markAllBtn: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: "#F35B04", borderRadius: 20 },
  markAllText: { color: "white", fontWeight: "700", fontSize: 13 },
  badgeBanner: {
    backgroundColor: "#FFF3EC", borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14,
    marginBottom: 14, borderWidth: 1.5, borderColor: "#F7C3A8",
  },
  badgeBannerText: { color: "#E85D1F", fontWeight: "700", fontSize: 14 },
  empty: { alignItems: "center", paddingVertical: 48 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontWeight: "900", color: "#1C1412", marginBottom: 6 },
  emptyText: { color: "#8F837D", fontSize: 14 },
  card: {
    flexDirection: "row", alignItems: "flex-start", backgroundColor: "white",
    borderRadius: 18, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 16, marginBottom: 10, gap: 12,
  },
  cardUnread: { borderColor: "#F7C3A8", backgroundColor: "#FFFAF8" },
  cardLeft: { paddingTop: 2 },
  cardIcon: { fontSize: 24 },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#3A2E2A", marginBottom: 4 },
  cardTitleUnread: { fontWeight: "900", color: "#1C1412" },
  cardBody2: { fontSize: 14, color: "#7B6F6A", lineHeight: 20, marginBottom: 4 },
  cardDate: { fontSize: 12, color: "#9B8E88", fontWeight: "600" },
  dot: {
    width: 10, height: 10, borderRadius: 5, backgroundColor: "#F35B04",
    marginTop: 4, flexShrink: 0,
  },
});
