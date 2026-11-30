import { Audio } from "expo-av";
import * as ImagePicker from "expo-image-picker";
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
import { useAuth } from "../../src/hooks/useAuth";
import {
  getMessages,
  markConversationRead,
  sendMessage,
  uploadMessageAttachment,
} from "../../src/lib/messaging";
import { subscribeToMessages } from "../../src/lib/realtime";
import type { Message } from "../../src/types/messaging";

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

type RecordingState = "idle" | "recording" | "uploading";

export default function ConversationDetailPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const listRef = useRef<FlatList>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");

  // Rôle utilisateur dans la conversation (déterminé côté client)
  const [role, setRole] = useState<"client" | "artisan">("client");

  const load = async () => {
    try {
      const data = await getMessages(id!);
      setMessages(data);
      // Marquer comme lu
      await markConversationRead(id!, role);
    } catch {
      // Silently handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!id) return;
    load();

    unsubRef.current = subscribeToMessages(id, (newMsg) => {
      setMessages((prev) => {
        if (prev.find((m) => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
      listRef.current?.scrollToEnd({ animated: true });
    });

    return () => {
      unsubRef.current?.();
    };
  }, [id]);

  const handleSend = async () => {
    if (!text.trim() || !id) return;
    const content = text.trim();
    setText("");
    setSending(true);
    try {
      const msg = await sendMessage({
        conversation_id: id,
        content,
        message_type: "text",
      });
      setMessages((prev) => [...prev, msg]);
      listRef.current?.scrollToEnd({ animated: true });
    } catch {
      setText(content); // restore on error
    } finally {
      setSending(false);
    }
  };

  const handlePickImage = async () => {
    if (!id) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setSending(true);
    try {
      const msg = await sendMessage({
        conversation_id: id,
        message_type: "image",
      });
      await uploadMessageAttachment(msg.id, {
        uri: asset.uri,
        name: asset.fileName ?? `photo_${Date.now()}.jpg`,
        type: asset.mimeType ?? "image/jpeg",
        size: asset.fileSize,
      }, "message-media");
      setMessages((prev) => [...prev, msg]);
    } catch (e) {
      console.error("Erreur envoi image:", e);
    } finally {
      setSending(false);
    }
  };

  const startRecording = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setRecordingState("recording");
    } catch (e) {
      console.error("Erreur démarrage enregistrement:", e);
    }
  };

  const stopRecording = async () => {
    if (!recordingRef.current || !id) return;
    setRecordingState("uploading");
    try {
      await recordingRef.current.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      if (!uri) return;

      const durationMs = 0; // expo-av ne fournit pas la durée après stopAndUnload

      const msg = await sendMessage({
        conversation_id: id,
        message_type: "voice",
        metadata: { duration_seconds: Math.round(durationMs / 1000) },
      });
      await uploadMessageAttachment(msg.id, {
        uri,
        name: `voice_${Date.now()}.m4a`,
        type: "audio/m4a",
        durationSeconds: Math.round(durationMs / 1000),
      }, "meetisan-docs");
      setMessages((prev) => [...prev, msg]);
    } catch (e) {
      console.error("Erreur envoi vocal:", e);
    } finally {
      setRecordingState("idle");
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isMine = item.sender_id === user?.id;
    const isSystem = item.message_type === "system";

    if (isSystem) {
      return (
        <View style={styles.systemMsg}>
          <Text style={styles.systemText}>{item.content}</Text>
        </View>
      );
    }

    return (
      <View style={[styles.msgRow, isMine ? styles.msgRowMine : styles.msgRowOther]}>
        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
          {item.is_moderated ? (
            <Text style={styles.modText}>[Message modéré]</Text>
          ) : item.message_type === "voice" ? (
            <Text style={isMine ? styles.msgTextMine : styles.msgText}>
              🎤 Message vocal {item.metadata?.duration_seconds
                ? `(${item.metadata.duration_seconds}s)`
                : ""}
            </Text>
          ) : item.message_type === "image" ? (
            <Text style={isMine ? styles.msgTextMine : styles.msgText}>📷 Photo</Text>
          ) : item.message_type === "file" ? (
            <Text style={isMine ? styles.msgTextMine : styles.msgText}>📎 Fichier</Text>
          ) : (
            <Text style={isMine ? styles.msgTextMine : styles.msgText}>{item.content}</Text>
          )}
          <Text style={[styles.msgTime, isMine ? styles.msgTimeMine : styles.msgTimeOther]}>
            {formatTime(item.created_at)}
            {isMine && item.status === "read" && " ✓✓"}
            {isMine && item.status === "delivered" && " ✓"}
          </Text>
        </View>
      </View>
    );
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
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Conversation</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={80}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messageList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />

        {/* Barre d'envoi */}
        <View style={styles.inputBar}>
          <TouchableOpacity style={styles.iconBtn} onPress={handlePickImage} disabled={sending}>
            <Text style={styles.iconText}>📷</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.iconBtn, recordingState === "recording" && styles.iconBtnActive]}
            onPressIn={startRecording}
            onPressOut={stopRecording}
            disabled={sending}
          >
            {recordingState === "uploading" ? (
              <ActivityIndicator size="small" color="#F35B04" />
            ) : (
              <Text style={styles.iconText}>🎤</Text>
            )}
          </TouchableOpacity>

          <TextInput
            style={styles.textInput}
            value={text}
            onChangeText={setText}
            placeholder="Message..."
            multiline
            maxLength={1000}
            returnKeyType="send"
            onSubmitEditing={handleSend}
          />

          <TouchableOpacity
            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!text.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.sendText}>→</Text>
            )}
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
    flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: "#E7D8CF", backgroundColor: "white",
  },
  backBtn: { marginRight: 12, padding: 4 },
  backText: { fontSize: 22, color: "#1C1412" },
  headerTitle: { fontSize: 18, fontWeight: "900", color: "#1C1412" },
  messageList: { padding: 16, paddingBottom: 8 },
  msgRow: { marginBottom: 8, flexDirection: "row" },
  msgRowMine: { justifyContent: "flex-end" },
  msgRowOther: { justifyContent: "flex-start" },
  bubble: { maxWidth: "78%", borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14 },
  bubbleMine: { backgroundColor: "#F35B04", borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: "white", borderWidth: 1, borderColor: "#E7D8CF", borderBottomLeftRadius: 4 },
  msgText: { color: "#1C1412", fontSize: 15, lineHeight: 20 },
  msgTextMine: { color: "white", fontSize: 15, lineHeight: 20 },
  modText: { color: "#9B8E88", fontStyle: "italic", fontSize: 14 },
  msgTime: { fontSize: 11, marginTop: 4 },
  msgTimeOther: { color: "#9B8E88" },
  msgTimeMine: { color: "rgba(255,255,255,0.7)", textAlign: "right" },
  systemMsg: { alignItems: "center", marginVertical: 8 },
  systemText: { color: "#9B8E88", fontSize: 12, fontStyle: "italic" },
  inputBar: {
    flexDirection: "row", alignItems: "flex-end", padding: 10, gap: 8,
    borderTopWidth: 1, borderTopColor: "#E7D8CF", backgroundColor: "white",
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, alignItems: "center",
    justifyContent: "center", backgroundColor: "#F6F1EA",
  },
  iconBtnActive: { backgroundColor: "#FFDDD0" },
  iconText: { fontSize: 18 },
  textInput: {
    flex: 1, minHeight: 40, maxHeight: 120, borderWidth: 1.5, borderColor: "#E7D8CF",
    borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15,
    backgroundColor: "#FAFAF8",
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: "#F35B04",
    alignItems: "center", justifyContent: "center",
  },
  sendBtnDisabled: { backgroundColor: "#F7C3A8" },
  sendText: { color: "white", fontSize: 20, fontWeight: "900" },
});
