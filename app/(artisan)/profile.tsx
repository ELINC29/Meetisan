import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useAuth } from "../../src/hooks/useAuth";
import {
  ActivityIndicator,
  Alert,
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

type ArtisanProfile = {
  id: string;
  user_id: string;
  full_name: string | null;
  phone: string | null;
  city: string | null;
  quartier: string | null;
  address_precision: string | null;
  bio: string | null;
  plan: string | null;
  badge: string | null;
  verification_status: string | null;
};

export default function ArtisanProfilePage() {
  const router = useRouter();
  const { signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [artisan, setArtisan] = useState<ArtisanProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data, error } = await supabase
        .from("artisans")
        .select("id, user_id, full_name, phone, city, quartier, address_precision, bio, plan, badge, verification_status")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;
      setArtisan(data);
    } catch (error) {
      console.error("Erreur profil artisan:", error);
      setError("Impossible de charger ton profil. Réessaie.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    setError(null);
    await loadProfile();
  };

  const reload = async () => {
    setLoading(true);
    setError(null);
    await loadProfile();
  };

  const handleLogout = async () => {
    try {
      await signOut();
      // La NavigationGuard redirige automatiquement vers /onboarding
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Déconnexion impossible.");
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
        <Text style={styles.title}>Mon profil</Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>👤</Text>
          </View>

          <Text style={styles.name}>{artisan?.full_name || "Artisan"}</Text>
          <Text style={styles.status}>
            {artisan?.verification_status || "not_submitted"}
          </Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>📞 Téléphone</Text>
          <Text style={styles.infoValue}>{artisan?.phone || "-"}</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>📍 Localisation</Text>
          <Text style={styles.infoValue}>
            {artisan?.quartier || "-"}, {artisan?.city || "-"}
          </Text>
          {!!artisan?.address_precision && (
            <Text style={styles.infoSub}>{artisan.address_precision}</Text>
          )}
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>📄 Plan</Text>
          <Text style={styles.infoValue}>{artisan?.plan || "starter"}</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>🏅 Badge</Text>
          <Text style={styles.infoValue}>{artisan?.badge || "Nouveau"}</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>📝 Bio</Text>
          <Text style={styles.infoValue}>
            {artisan?.bio || "Aucune description pour le moment."}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => router.push("/(artisan)/edit-profile")}
        >
          <Text style={styles.primaryBtnText}>Modifier le profil</Text>
        </TouchableOpacity>

        {/* Section sécurité */}
        <View style={styles.securityCard}>
          <Text style={styles.securityTitle}>Sécurité</Text>
          <TouchableOpacity style={styles.securityRow} onPress={() => router.push("/auth/change-password")}>
            <Text style={styles.securityIcon}>🔒</Text>
            <Text style={styles.securityLabel}>Changer le mot de passe</Text>
            <Text style={styles.securityChevron}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.securityRow} onPress={() => router.push("/auth/verify")}>
            <Text style={styles.securityIcon}>🪪</Text>
            <Text style={styles.securityLabel}>Vérification d'identité</Text>
            <Text style={styles.securityChevron}>›</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutBtnText}>Se déconnecter</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: 18, paddingBottom: 40 },
  title: {
    fontSize: 28,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 16,
  },
  profileCard: {
    backgroundColor: "white",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 22,
    alignItems: "center",
    marginBottom: 16,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: "#FFF1E9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: { fontSize: 34 },
  name: {
    fontSize: 22,
    fontWeight: "900",
    color: "#1C1412",
    marginBottom: 6,
  },
  status: {
    fontSize: 13,
    color: "#8F837D",
    fontWeight: "700",
  },
  infoCard: {
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 13,
    color: "#8F837D",
    fontWeight: "800",
    marginBottom: 6,
  },
  infoValue: {
    fontSize: 18,
    color: "#1C1412",
    fontWeight: "900",
  },
  infoSub: {
    marginTop: 6,
    color: "#7B6F6A",
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: "#E85D1F",
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 8,
    marginBottom: 12,
  },
  primaryBtnText: {
    color: "white",
    fontWeight: "900",
    fontSize: 15,
  },
  logoutBtn: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    paddingVertical: 15,
    alignItems: "center",
    backgroundColor: "white",
    marginTop: 12,
  },
  logoutBtnText: {
    color: "#C0392B",
    fontWeight: "900",
    fontSize: 15,
  },
  securityCard: {
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginTop: 8,
  },
  securityTitle: { fontSize: 14, fontWeight: "800", color: "#1C1412", marginBottom: 12 },
  securityRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: 12 },
  securityIcon: { fontSize: 20 },
  securityLabel: { flex: 1, fontSize: 14, fontWeight: "700", color: "#1C1412" },
  securityChevron: { fontSize: 20, color: "#C4B5AF" },
});