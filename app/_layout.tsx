import { Stack } from "expo-router";
import { View, StyleSheet } from "react-native";
import { AuthProvider } from "../src/providers/AuthProvider";
import NavigationGuard from "../src/components/NavigationGuard";
import OfflineBanner from "../src/components/OfflineBanner";
import { useNotificationNavigation } from "../src/hooks/useNotificationNavigation";

function AppContent() {
  useNotificationNavigation();
  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <View style={styles.root}>
        <NavigationGuard />
        <AppContent />
        <OfflineBanner />
      </View>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
