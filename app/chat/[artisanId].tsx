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
    chatDraftKey,
    cleanLegacyKey,
    clearDraft,
    loadDraft,
    saveDraft,
} from "../../src/lib/draftStorage";
import { useNetworkStatus } from "../../src/hooks/useNetworkStatus";
import { supabase } from "../../src/lib/supabase";

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
};

type ArtisanMini = {
  id: string;
  user_id: string;
  full_name: string | null;
};

export default function ChatWithArtisanPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ artisanId?: string }>();
  const artisanId = typeof params.artisanId === "string" ? params.artisanId : "";

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState("");
  const [artisan, setArtisan] = useState<ArtisanMini | null>(null);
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
    if (!artisanId) return;
    cleanLegacyKey(`draft_chat_${artisanId}`);
  }, [artisanId]);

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

  const ensureConversation = async (
    clientAuthId: string,
    artisanAuthId: string
  ) => {
    const { data: existing, error: existingError } = await supabase
      .from("conversations")
      .select("id")
      .eq("client_id", clientAuthId)
      .eq("artisan_id", artisanAuthId)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing?.id) {
      return existing.id as string;
    }

    const { data: created, error: createError } = await supabase
      .from("conversations")
      .insert([{ client_id: clientAuthId, artisan_id: artisanAuthId }])
      .select("id")
      .single();

    if (createError) throw createError;
    return created.id as string;
  };

  const loadPage = async () => {
    try {
      if (!artisanId) {
        router.back();
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/auth/login?type=client");
        return;
      }

      setCurrentUserId(user.id);

      const { data: artisanData, error: artisanError } = await supabase
        .from("artisans")
        .select("id, user_id, full_name")
        .eq("id", artisanId)
        .maybeSingle();

      if (artisanError) throw artisanError;
      if (!artisanData) {
        router.back();
        return;
      }

      const artisanRecord = artisanData as ArtisanMini;
      setArtisan(artisanRecord);

      const convId = await ensureConversation(user.id, artisanRecord.user_id);
      setConversationId(convId);

      await loadMessages(convId);
      await markMessagesAsRead(convId, user.id);

      // Chargement du brouillon isolé par utilisateur
      const key = chatDraftKey(user.id, artisanId);
      const saved = await loadDraft(key, user.id);
      if (saved) setContent(saved);
    } catch (err) {
      console.error("Erreur chat:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!artisanId) return;
    loadPage();
  }, [artisanId]);

  useEffect(() => {
    if (!conversationId || !currentUserId) return;

    const channel = supabase
      .channel(`chat-${conversationId}`)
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
    if (currentUserId && artisanId) {
      saveDraft(chatDraftKey(currentUserId, artisanId), text, currentUserId);
    }
  };

  const handleSend = async () => {
    if (sendingRef.current || !content.trim() || !conversationId || !currentUserId || !artisan?.user_id) {
      return;
    }

    sendingRef.current = true;
    setSending(true);
    try {
      const { error } = await supabase.from("messages").insert([
        {
          conversation_id: conversationId,
          sender_id: currentUserId,
          receiver_id: artisan.user_id,
          content: content.trim(),
        },
      ]);

      if (error) throw error;
      setContent("");
      clearDraft(chatDraftKey(currentUserId, artisanId));
    } catch (err) {
      console.error("Erreur envoi message:", err);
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
          <ActivityIndicator size="large" color="#F35B04" />
          <Text style={styles.loadingText}>Chargement du chat...</Text>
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
            <Text style={styles.headerTitle}>{artisan?.full_name || "Chat"}</Text>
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
                Commence la conversation avec cet artisan.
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
  loadingText: { marginTop: 12, color: "#7B6F6A", fontWeight: "700" },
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
  myBubble: { alignSelf: "flex-end", backgroundColor: "#F35B04" },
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
    backgroundColor: "#F35B04",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sendBtnText: { color: "white", fontWeight: "900" },
});
