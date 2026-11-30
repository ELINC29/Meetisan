import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { supabase } from "../../src/lib/supabase";
import { isValidEmail, isIvorianPhone, normalizeIvorianPhone } from "../../src/lib/validation";

type ClientProfile = {
  id: string;
  full_name: string | null;
  city: string | null;
  quartier: string | null;
};

export default function ClientProfile() {
  const router = useRouter();
  const { user, signOut, updateProfile, isEmailVerified } = useAuth();
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editName, setEditName] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editQuartier, setEditQuartier] = useState("");

  const loadProfile = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, city, quartier")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      setProfile(data);
    } catch (err) {
      console.error("Erreur profil client:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadProfile(); }, [user]);

  const onRefresh = async () => { setRefreshing(true); await loadProfile(); };

  const startEditing = () => {
    setEditName(profile?.full_name ?? "");
    setEditCity(profile?.city ?? "");
    setEditQuartier(profile?.quartier ?? "");
    setEditing(true);
  };

  const handleSave = async () => {
    if (!editName.trim()) {
      Alert.alert("Erreur", "Le nom ne peut pas être vide !");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: editName.trim(), city: editCity.trim(), quartier: editQuartier.trim() })
        .eq("id", user!.id);
      if (error) throw error;
      await updateProfile({ full_name: editName.trim() });
      setProfile((prev) => prev ? { ...prev, full_name: editName.trim(), city: editCity.trim(), quartier: editQuartier.trim() } : prev);
      setEditing(false);
      Alert.alert("Succès !", "Profil mis à jour.");
    } catch (err: unknown) {
      Alert.alert("Erreur", (err as Error)?.message || "Impossible de sauvegarder.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    Alert.alert("Déconnexion", "Es-tu sûr(e) de vouloir te déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      { text: "Se déconnecter", style: "destructive", onPress: async () => { await signOut(); router.replace("/onboarding"); } },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color="#E8500A" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E8500A" />}>

        {/* En-tête profil */}
        <View style={styles.headerCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{(profile?.full_name ?? user?.email ?? "?")[0].toUpperCase()}</Text>
          </View>
          <Text style={styles.profileName}>{profile?.full_name ?? "Mon profil"}</Text>
          <Text style={styles.profileEmail}>{user?.email}</Text>
          {!isEmailVerified && (
            <TouchableOpacity style={styles.verifyBadge} onPress={() => router.push(`/auth/email-verify?email=${encodeURIComponent(user?.email ?? "")}&type=client`)}>
              <Text style={styles.verifyBadgeText}>⚠️ Email non vérifié — Vérifier</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Infos personnelles */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Infos personnelles</Text>
            {!editing && (
              <TouchableOpacity onPress={startEditing}>
                <Text style={styles.editBtn}>Modifier ✏️</Text>
              </TouchableOpacity>
            )}
          </View>

          {editing ? (
            <View style={styles.editForm}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Nom complet</Text>
                <TextInput style={styles.textInput} value={editName} onChangeText={setEditName} placeholder="Ton nom" placeholderTextColor="#C4B5AF" />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Ville</Text>
                <TextInput style={styles.textInput} value={editCity} onChangeText={setEditCity} placeholder="Abidjan" placeholderTextColor="#C4B5AF" />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Quartier</Text>
                <TextInput style={styles.textInput} value={editQuartier} onChangeText={setEditQuartier} placeholder="Cocody" placeholderTextColor="#C4B5AF" />
              </View>
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditing(false)}>
                  <Text style={styles.cancelBtnText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.saveBtn, saving && styles.saveBtnDisabled]} onPress={handleSave} disabled={saving}>
                  <Text style={styles.saveBtnText}>{saving ? "..." : "Sauvegarder"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.infoList}>
              <InfoRow icon="👤" label="Nom" value={profile?.full_name ?? "—"} />
              <InfoRow icon="📍" label="Ville" value={profile?.city ?? "—"} />
              <InfoRow icon="🏘️" label="Quartier" value={profile?.quartier ?? "—"} />
            </View>
          )}
        </View>

        {/* Sécurité */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sécurité</Text>
          <View style={styles.actionList}>
            <TouchableOpacity style={styles.actionRow} onPress={() => router.push("/auth/change-password")}>
              <Text style={styles.actionIcon}>🔒</Text>
              <Text style={styles.actionLabel}>Changer le mot de passe</Text>
              <Text style={styles.actionChevron}>›</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionRow} onPress={() => router.push(`/auth/email-verify?email=${encodeURIComponent(user?.email ?? "")}&type=client`)}>
              <Text style={styles.actionIcon}>📧</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.actionLabel}>Email</Text>
                <Text style={styles.actionSub}>{isEmailVerified ? "✅ Vérifié" : "⚠️ Non vérifié"}</Text>
              </View>
              <Text style={styles.actionChevron}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Déconnexion */}
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Se déconnecter</Text>
        </TouchableOpacity>

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoIcon}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF8F0" },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
  headerCard: { backgroundColor: "white", borderRadius: 20, padding: 24, alignItems: "center", marginBottom: 20, borderWidth: 1.5, borderColor: "#EBD9CF" },
  avatarCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: "#E8500A", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  avatarText: { fontSize: 32, fontWeight: "900", color: "white" },
  profileName: { fontSize: 20, fontWeight: "900", color: "#1C1412", marginBottom: 4 },
  profileEmail: { fontSize: 13, color: "#9B8E88", fontWeight: "500" },
  verifyBadge: { marginTop: 10, backgroundColor: "#FFF3EC", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: "#F59E0B" },
  verifyBadgeText: { fontSize: 12, color: "#D97706", fontWeight: "700" },
  section: { backgroundColor: "white", borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1.5, borderColor: "#EBD9CF" },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#1C1412", marginBottom: 12 },
  editBtn: { fontSize: 13, color: "#E8500A", fontWeight: "700" },
  infoList: { gap: 12 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  infoIcon: { fontSize: 20 },
  infoLabel: { fontSize: 11, color: "#9B8E88", fontWeight: "600", marginBottom: 1 },
  infoValue: { fontSize: 15, color: "#1C1412", fontWeight: "700" },
  editForm: { gap: 12 },
  inputGroup: { gap: 4 },
  inputLabel: { fontSize: 12, fontWeight: "700", color: "#7B6F6A" },
  textInput: { backgroundColor: "#FFF8F0", borderRadius: 12, borderWidth: 1.5, borderColor: "#EBD9CF", paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: "#1C1412" },
  editActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn: { flex: 1, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: "#EBD9CF", alignItems: "center" },
  cancelBtnText: { color: "#7B6F6A", fontWeight: "700", fontSize: 14 },
  saveBtn: { flex: 1, padding: 12, borderRadius: 12, backgroundColor: "#E8500A", alignItems: "center" },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: "white", fontWeight: "800", fontSize: 14 },
  actionList: { gap: 4 },
  actionRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, gap: 12 },
  actionIcon: { fontSize: 20 },
  actionLabel: { flex: 1, fontSize: 14, fontWeight: "700", color: "#1C1412" },
  actionSub: { fontSize: 12, color: "#9B8E88", marginTop: 1 },
  actionChevron: { fontSize: 20, color: "#C4B5AF" },
  signOutBtn: { backgroundColor: "white", borderRadius: 18, padding: 18, alignItems: "center", borderWidth: 2, borderColor: "#DC2626", marginTop: 8 },
  signOutText: { color: "#DC2626", fontSize: 15, fontWeight: "800" },
});
