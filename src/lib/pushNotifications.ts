import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "./supabase";

export type PushRegistrationResult =
  | { success: true; token: string }
  | { success: false; reason: string };

/**
 * Demande la permission et enregistre le token Expo Push.
 * Ne lève jamais d'exception — retourne toujours un objet résultat.
 * Conforme à la règle CLAUDE.md : ne plante pas l'app si EAS projectId absent.
 */
export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (!Device.isDevice) {
    return { success: false, reason: "not_a_device" };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return { success: false, reason: "permission_denied" };
  }

  try {
    // EAS projectId optionnel — si absent, Expo utilise le fallback development token
    const { data: token } = await Notifications.getExpoPushTokenAsync();

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Meetisan",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#F35B04",
      });
    }

    const platform =
      Platform.OS === "ios"
        ? "ios"
        : Platform.OS === "android"
        ? "android"
        : "web";

    // Persister le token en base
    await supabase.from("push_tokens").upsert(
      { token, platform, is_active: true },
      { onConflict: "token" }
    );

    return { success: true, token };
  } catch (e) {
    const reason = e instanceof Error ? e.message : "unknown_error";
    return { success: false, reason };
  }
}

/**
 * Configure le comportement des notifications quand l'app est au premier plan.
 */
export function configureForegroundNotificationBehavior(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}
