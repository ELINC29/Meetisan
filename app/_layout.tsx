import { Stack } from "expo-router";
import { AuthProvider } from "../src/providers/AuthProvider";
import NavigationGuard from "../src/components/NavigationGuard";
import { useNotificationNavigation } from "../src/hooks/useNotificationNavigation";

function AppContent() {
  useNotificationNavigation();
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <NavigationGuard />
      <AppContent />
    </AuthProvider>
  );
}
