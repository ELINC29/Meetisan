import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../src/lib/supabase";
import { analyzePassword } from "../../src/lib/validation";

export default function ChangePassword() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);

  const pwAnalysis = analyzePassword(newPassword);
  const pwColors: Record<string, string> = { weak: "#DC2626", medium: "#F59E0B", strong: "#16A34A", very_strong: "#059669" };
  const pwLabels: Record<string, string> = { weak: "Faible", medium: "Moyen", strong: "Fort", very_strong: "Très fort" };

  const handleChange = async () => {
    if (!currentPassword || !newPassword || !confirm) {
      Alert.alert("Erreur", "Remplis tous les champs !");
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert("Erreur", "Le nouveau mot de passe doit comporter au moins 6 caractères !");
      return;
    }
    if (newPassword !== confirm) {
      Alert.alert("Erreur", "Les mots de passe ne correspondent pas !");
      return;
    }
    if (newPassword === currentPassword) {
      Alert.alert("Erreur", "Le nouveau mot de passe doit être différent de l'ancien !");
      return;
    }

    setLoading(true);
    try {
      // Re-authenticate with current password first
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error("Utilisateur introuvable");

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (signInError) {
        Alert.alert("Erreur", "Mot de passe actuel incorrect !");
        return;
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;

      Alert.alert("Succès !", "Ton mot de passe a été modifié.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (err: unknown) {
      Alert.alert("Erreur", (err as Error)?.message || "Impossible de modifier le mot de passe.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.bgCircle1} />

        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Changer le mot de passe</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mot de passe actuel</Text>
            <View style={styles.inputBox}>
              <Text style={styles.inputIcon}>🔒</Text>
              <TextInput
                style={styles.input}
                placeholder="Ton mot de passe actuel"
                placeholderTextColor="#C4B5AF"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={!showPasswords}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nouveau mot de passe</Text>
            <View style={styles.inputBox}>
              <Text style={styles.inputIcon}>🔑</Text>
              <TextInput
                style={styles.input}
                placeholder="Minimum 6 caractères"
                placeholderTextColor="#C4B5AF"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showPasswords}
              />
              <TouchableOpacity onPress={() => setShowPasswords((v) => !v)}>
                <Text style={styles.eyeIcon}>{showPasswords ? "🙈" : "👁️"}</Text>
              </TouchableOpacity>
            </View>
            {newPassword.length > 0 && (
              <View style={styles.pwStrengthRow}>
                {[0, 1, 2, 3].map((i) => (
                  <View key={i} style={[styles.pwBar, { backgroundColor: i < pwAnalysis.score ? pwColors[pwAnalysis.strength] : "#EBD9CF" }]} />
                ))}
                <Text style={[styles.pwLabel, { color: pwColors[pwAnalysis.strength] }]}>{pwLabels[pwAnalysis.strength]}</Text>
              </View>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Confirmer le nouveau mot de passe</Text>
            <View style={[styles.inputBox, confirm.length > 0 ? { borderColor: confirm === newPassword ? "#16A34A" : "#DC2626" } : {}]}>
              <Text style={styles.inputIcon}>🔐</Text>
              <TextInput
                style={styles.input}
                placeholder="Répète le nouveau mot de passe"
                placeholderTextColor="#C4B5AF"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry={!showPasswords}
              />
              {confirm.length > 0 && <Text style={{ fontSize: 16 }}>{confirm === newPassword ? "✅" : "❌"}</Text>}
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.btnPrimary, loading && styles.btnLoading]}
          onPress={handleChange}
          disabled={loading}
        >
          <Text style={styles.btnText}>{loading ? "Modification..." : "Modifier le mot de passe →"}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF8F0" },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  bgCircle1: { position: "absolute", width: 250, height: 250, borderRadius: 125, backgroundColor: "#E8500A08", top: -60, right: -60 },
  header: { paddingTop: 56, marginBottom: 32, flexDirection: "row", alignItems: "center", gap: 16 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: "white", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#EBD9CF" },
  backArrow: { fontSize: 18, color: "#1C1412" },
  headerTitle: { fontSize: 18, fontWeight: "900", color: "#1C1412" },
  form: { gap: 16, marginBottom: 24 },
  inputGroup: { gap: 8 },
  label: { fontSize: 13, fontWeight: "700", color: "#1C1412" },
  inputBox: { flexDirection: "row", alignItems: "center", backgroundColor: "white", borderRadius: 14, borderWidth: 1.5, borderColor: "#EBD9CF", paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  inputIcon: { fontSize: 18 },
  input: { flex: 1, fontSize: 15, color: "#1C1412", fontWeight: "500" },
  eyeIcon: { fontSize: 18 },
  pwStrengthRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  pwBar: { flex: 1, height: 4, borderRadius: 2 },
  pwLabel: { fontSize: 11, fontWeight: "700", marginLeft: 4 },
  btnPrimary: { backgroundColor: "#E8500A", borderRadius: 18, padding: 18, alignItems: "center", shadowColor: "#E8500A", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 20 },
  btnLoading: { opacity: 0.7 },
  btnText: { color: "white", fontSize: 16, fontWeight: "800" },
});
