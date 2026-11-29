import { Stack } from "expo-router";
import { useNotificationNavigation } from "../src/hooks/useNotificationNavigation";

export default function RootLayout() {

  // 🔥 TU AJOUTES JUSTE ÇA
  useNotificationNavigation();

  return (
    <Stack screenOptions={{ headerShown: false }} />
  );
}