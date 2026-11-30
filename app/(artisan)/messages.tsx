import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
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

type Conversation = {
  id: string;
  client_id: string;
  artisan_id: string;
  booking_id: string | null;
  created_at: string;
};

type ClientMini = {
  id: string;
  full_name: string | null;
  city: string | null;
  quartier: string | null;
};

type MessageMini = {
  id: string;
  conversation_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
};

type ConversationItem = {
  conversation: Conversation;
  client: ClientMini | null;
  lastMessage: MessageMini | null;
  unreadCount: number;
};

function formatDate(value?: string | null) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("fr-FR");
}

export default function ArtisanMessagesPage() {
  const router = useRouter();
  const channelRef = useRef<any>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState("");
  const [items, setItems] = useState<ConversationItem[]>([]);

  const loadConversations = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setItems([]);
        return;
      }

      setCurrentUserId(user.id);

      const { data: conversations, error: convError } = await supabase
        .from("conversations")
        .select("id, client_id, artisan_id, booking_id, created_at")
        .eq("artisan_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30);

      if (convError) throw convError;

      const convList = (conversations as Conversation[]) || [];

      if (convList.length === 0) {
        setItems([]);
        return;
      }

      const clientIds = Array.from(
        new Set(convList.map((c) => c.client_id).filter(Boolean))
      );

      const { data: clients, error: clientsError } = await supabase
        .from("profiles")
        .select("id, full_name, city, quartier")
        .in("id", clientIds);

      if (clientsError) throw clientsError;

      const clientMap = new Map(
        ((clients as ClientMini[]) || []).map((c) => [c.id, c])
      );

      const convIds = convList.map((c) => c.id);

      const { data: messages, error: msgError } = await supabase
        .from("messages")
        .select("id, conversation_id, sender_id, receiver_id, content, created_at, is_read")
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false });

      if (msgError) throw msgError;

      const msgList = (messages as MessageMini[]) || [];

      const grouped = new Map<string, MessageMini[]>();
      msgList.forEach((m) => {
        const arr = grouped.get(m.conversation_id) || [];
        arr.push(m);
        grouped.set(m.conversation_id, arr);
      });

      const merged: ConversationItem[] = convList.map((conv) => {
        const convMessages = grouped.get(conv.id) || [];
        const lastMessage = convMessages[0] || null;
        const unreadCount = convMessages.filter(
          (m) => m.receiver_id === user.id && !m.is_read
        ).length;

        return {
          conversation: conv,
          client: clientMap.get(conv.client_id) || null,
          lastMessage,
          unreadCount,
        };
      });

      setItems(merged);
    } catch (error) {
      console.error("Erreur conversations artisan:", error);
      setError("Impossible de charger tes conversations. Réessaie.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const setupRealtime = async () => {
      await loadConversations();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !mounted) return;

      const channel = supabase
        .channel(`artisan-conversations-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "messages",
            filter: `receiver_id=eq.${user.id}`,
          },
          async () => {
            await loadConversations();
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
    await loadConversations();
  };

  const reload = async () => {
    setLoading(true);
    setError(null);
    await loadConversations();
  };

  const totalUnread = useMemo(
    () => items.reduce((sum, item) => sum + item.unreadCount, 0),
    [items]
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#E85D1F" />
          <Text style={styles.loadingText}>Chargement des conversations...</Text>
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
        <Text style={styles.pageTitle}>Messages clients</Text>

        <View style={styles.topCard}>
          <Text style={styles.topTitle}>Conversations</Text>
          <Text style={styles.topValue}>{items.length}</Text>
          <Text style={styles.topSub}>Non lus : {totalUnread}</Text>
        </View>

        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>💬</Text>
            <Text style={styles.emptyTitle}>Aucune conversation</Text>
            <Text style={styles.emptyText}>
              Les messages des clients apparaîtront ici.
            </Text>
          </View>
        ) : (
          items.map((item) => (
            <TouchableOpacity
              key={item.conversation.id}
              style={styles.card}
              onPress={() =>
                router.push({
                  pathname: "/chat/client/[conversationId]",
                  params: { conversationId: item.conversation.id },
                })
              }
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    {item.client?.full_name || "Client"}
                  </Text>
                  <Text style={styles.cardMeta}>
                    📍 {item.client?.quartier || "-"}, {item.client?.city || "-"}
                  </Text>
                </View>

                {item.unreadCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.unreadCount}</Text>
                  </View>
                )}
              </View>

              <Text style={styles.previewText}>
                {item.lastMessage?.content || "Aucun message"}
              </Text>

              <Text style={styles.dateText}>
                {formatDate(item.lastMessage?.created_at || item.conversation.created_at)}
              </Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  container: { padding: 18, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: {
    marginTop: 12,
    color: "#7B6F6A",
    fontWeight: "600",
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 18,
  },
  topCard: {
    backgroundColor: "#1C0A00",
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
  },
  topTitle: {
    color: "#E8D7CF",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
  topValue: {
    color: "white",
    fontSize: 30,
    fontWeight: "900",
  },
  topSub: {
    color: "#F6C8B0",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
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
  card: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 12,
  },
  cardTop: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: "#1C1412",
  },
  cardMeta: {
    color: "#8F837D",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },
  previewText: {
    color: "#3A2E2A",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  dateText: {
    color: "#9B8E88",
    fontSize: 12,
    fontWeight: "700",
  },
  badge: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#E85D1F",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  badgeText: {
    color: "white",
    fontWeight: "900",
    fontSize: 12,
  },
});