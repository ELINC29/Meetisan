import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
    cleanLegacyKey,
    clearDraft,
    convDraftKey,
    loadDraft,
    saveDraft,
} from "../../../src/lib/draftStorage";
import { useNetworkStatus } from "../../../src/hooks/useNetworkStatus";
import { supabase } from "../../../src/lib/supabase";

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
};

type ClientMini = {
  id: string;
  full_name: string | null;
};

type ConversationMini = {
  id: string;
  client_id: string;
  artisan_id: string;
};

export default function ArtisanChatClientPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ conversationId?: string }>();
  const conversationId =
    typeof params.conversationId === "string" ? params.conversationId : "";

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [currentUserId, setCurrentUserId] = useState("");
  const [conversation, setConversation] = useState<ConversationMini | null>(null);
  const [client, setClient] = useState<ClientMini | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState("");

  const channelRef = useRef<any>(null);
  const listRef = useRef<FlatList<Message>>(null);
  const sendingRef = useRef(false);
  const wasOfflineRef = useRef(false);

  const { isConnected } = useNetworkStatus();

  // Resynchronisation au retour de connexion
  useEffect(() => {
    if (!isConnected) {
      wasOfflineRef.current = true;
      return;
    }
    if (!wasOfflineRef.current) return;
    wasOfflineRef.current = false;
    if (conversationId && currentUserId) {
      loadMessages(conversationId).catch(() => {});
      markMessagesAsRead(conversationId, currentUserId).catch(() => {});
    }
  }, [isConnected, conversationId, currentUserId]);

  // Nettoyage de l'ancienne clé non isolée
  useEffect(() => {
    if (!conversationId) return;
    cleanLegacyKey(`draft_conv_${conversationId}`);
  }, [conversationId]);

  const loadMessages = async (convId: string) => {
    const { data, error } = await supabase
      .from("messages")
      .select("id, conversation_id, sender_id, receiver_id, content, created_at, is_read")
      .eq("conversation_id", convId)
      .order("created_at", { ascending: true })
      .limit(100);

    if (error) throw error;
    setMessages((data as Message[]) || []);
  };

  const markMessagesAsRead = async (convId: string, myUserId: string) => {
    await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("conversation_id", convId)
      .eq("receiver_id", myUserId)
      .eq("is_read", false);
  };

  const loadPage = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/auth/login?type=artisan");
        return;
      }

      setCurrentUserId(user.id);

      const { data: conv, error: convError } = await supabase
        .from("conversations")
        .select("id, client_id, artisan_id")
        .eq("id", conversationId)
        .maybeSingle();

      if (convError) throw convError;
      if (!conv) {
        router.back();
        return;
      }

      setConversation(conv as ConversationMini);

      const { data: clientData, error: clientError } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("id", conv.client_id)
        .maybeSingle();

      if (clientError) throw clientError;
      setClient((clientData as ClientMini) || null);

      await loadMessages(conv.id);
      await markMessagesAsRead(conv.id, user.id);

      // Chargement du brouillon isolé par utilisateur
      const key = convDraftKey(user.id, conversationId);
      const saved = await loadDraft(key, user.id);
      if (saved) setContent(saved);
    } catch (err) {
      console.error("Erreur chat artisan:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!conversationId) return;
    loadPage();
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || !currentUserId) return;

    const channel = supabase
      .channel(`artisan-chat-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        async () => {
          await loadMessages(conversationId);
          await markMessagesAsRead(conversationId, currentUserId);
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [conversationId, currentUserId]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  const handleContentChange = (text: string) => {
    setContent(text);
    if (currentUserId && conversationId) {
      saveDraft(convDraftKey(currentUserId, conversationId), text, currentUserId);
    }
  };

  const handleSend = async () => {
    if (sendingRef.current || !content.trim() || !conversation || !currentUserId) return;

    sendingRef.current = true;
    setSending(true);
    try {
      const { error } = await supabase.from("messages").insert([
        {
          conversation_id: conversation.id,
          sender_id: currentUserId,
          receiver_id: conversation.client_id,
          content: content.trim(),
        },
      ]);

      if (error) throw error;
      setContent("");
      clearDraft(convDraftKey(currentUserId, conversationId));
    } catch (err) {
      console.error("Erreur envoi message artisan:", err);
      // Brouillon préservé en cas d'échec
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#E85D1F" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>{client?.full_name || "Client"}</Text>
            <Text style={styles.headerSub}>Discussion en temps réel</Text>
          </View>

          <View style={{ width: 42 }} />
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          renderItem={({ item }) => {
            const mine = item.sender_id === currentUserId;

            return (
              <View
                style={[
                  styles.messageBubble,
                  mine ? styles.myBubble : styles.theirBubble,
                ]}
              >
                <Text style={[styles.messageText, mine && styles.myMessageText]}>
                  {item.content}
                </Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyEmoji}>💬</Text>
              <Text style={styles.emptyTitle}>Aucun message</Text>
              <Text style={styles.emptyText}>
                Commence la discussion avec ce client.
              </Text>
            </View>
          }
        />

        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder="Écris ton message..."
            placeholderTextColor="#9B8E88"
            value={content}
            onChangeText={handleContentChange}
            multiline
          />

          <TouchableOpacity
            style={[styles.sendBtn, sending && { opacity: 0.7 }]}
            onPress={handleSend}
            disabled={sending}
          >
            <Text style={styles.sendBtnText}>
              {sending ? "..." : "Envoyer"}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#E7D8CF",
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#FFFDFC",
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: { fontSize: 18, fontWeight: "900", color: "#1C1412" },
  headerCenter: { alignItems: "center" },
  headerTitle: { fontSize: 18, fontWeight: "900", color: "#1C1412" },
  headerSub: { fontSize: 12, color: "#8F837D", fontWeight: "600", marginTop: 2 },
  messagesList: { padding: 16, paddingBottom: 24 },
  messageBubble: {
    maxWidth: "78%",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    marginBottom: 10,
  },
  myBubble: { alignSelf: "flex-end", backgroundColor: "#1C0A00" },
  theirBubble: {
    alignSelf: "flex-start",
    backgroundColor: "white",
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
  },
  messageText: { color: "#1C1412", fontSize: 14, lineHeight: 20, fontWeight: "600" },
  myMessageText: { color: "white" },
  emptyWrap: { alignItems: "center", justifyContent: "center", paddingTop: 60 },
  emptyEmoji: { fontSize: 40, marginBottom: 8 },
  emptyTitle: { fontSize: 18, fontWeight: "900", color: "#1C1412", marginBottom: 6 },
  emptyText: { fontSize: 14, color: "#8F837D", textAlign: "center" },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 14,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderTopColor: "#E7D8CF",
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: "#FFFDFC",
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: "#1C1412",
    maxHeight: 110,
  },
  sendBtn: {
    backgroundColor: "#1C0A00",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sendBtnText: { color: "white", fontWeight: "900" },
});
