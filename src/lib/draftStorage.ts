import AsyncStorage from "@react-native-async-storage/async-storage";

const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type DraftEntry = {
  content: string;
  savedAt: number;
  userId: string;
};

export function chatDraftKey(userId: string, artisanId: string): string {
  return `draft_v2_chat_${userId}_${artisanId}`;
}

export function convDraftKey(userId: string, conversationId: string): string {
  return `draft_v2_conv_${userId}_${conversationId}`;
}

export async function loadDraft(key: string, currentUserId: string): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const entry: DraftEntry = JSON.parse(raw);
    if (entry.userId !== currentUserId) {
      AsyncStorage.removeItem(key).catch(() => {});
      return null;
    }
    if (Date.now() - entry.savedAt > DRAFT_MAX_AGE_MS) {
      AsyncStorage.removeItem(key).catch(() => {});
      return null;
    }
    return entry.content;
  } catch {
    return null;
  }
}

export function saveDraft(key: string, content: string, userId: string): void {
  const entry: DraftEntry = { content, savedAt: Date.now(), userId };
  AsyncStorage.setItem(key, JSON.stringify(entry)).catch(() => {});
}

export function clearDraft(key: string): void {
  AsyncStorage.removeItem(key).catch(() => {});
}

export function cleanLegacyKey(legacyKey: string): void {
  AsyncStorage.removeItem(legacyKey).catch(() => {});
}
