import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type PushRegistrationResult =
  | { success: true; token: string }
  | { success: false; reason: "not_a_device" | "permission_denied" | "no_eas_project_id" | "unknown" };

// Enregistre le token push. Retourne un résultat typé plutôt que de lever une exception,
// pour permettre à l'app de démarrer normalement sans notifications configurées.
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

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#E8500A",
    });
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  // Si le projectId EAS est absent, on désactive silencieusement les notifications push.
  // L'app continue de fonctionner normalement. Pour activer les notifications :
  //   1. Créez un projet EAS : eas init
  //   2. Ajoutez le projectId dans app.json > extra > eas > projectId
  if (!projectId) {
    return { success: false, reason: "no_eas_project_id" };
  }

  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return { success: true, token: token.data };
  } catch {
    return { success: false, reason: "unknown" };
  }
}
