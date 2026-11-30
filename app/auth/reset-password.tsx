import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  Alert,
  Animated,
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

export default function ResetPassword() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const btnScale = useRef(new Animated.Value(1)).current;

  const pwAnalysis = analyzePassword(password);
  const pwColors: Record<string, string> = { weak: "#DC2626", medium: "#F59E0B", strong: "#16A34A", very_strong: "#059669" };
  const pwLabels: Record<string, string> = { weak: "Faible", medium: "Moyen", strong: "Fort", very_strong: "Très fort" };

  const handleReset = async () => {
    if (password.length < 6) {
      Alert.alert("Erreur", "Le mot de passe doit comporter au moins 6 caractères !");
      return;
    }
    if (password !== confirm) {
      Alert.alert("Erreur", "Les mots de passe ne correspondent pas !");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      Alert.alert("Succès !", "Ton mot de passe a été mis à jour.", [
        { text: "Se connecter", onPress: () => router.replace("/auth/login") },
      ]);
    } catch (err: unknown) {
      Alert.alert("Erreur", (err as Error)?.message || "Impossible de mettre à jour le mot de passe.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.bgCircle1} />

        <View style={styles.header}>
          <View style={styles.logoRow}>
            <View style={styles.logoBox}><Text style={styles.logoEmoji}>👷</Text></View>
            <Text style={styles.logoText}>MEE<Text style={styles.orange}>TISAN</Text></Text>
          </View>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>Nouveau mot de passe 🔐</Text>
          <Text style={styles.sub}>Choisis un nouveau mot de passe sécurisé pour ton compte.</Text>
          <View style={styles.titleAccentLine} />
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Nouveau mot de passe</Text>
            <View style={styles.inputBox}>
              <Text style={styles.inputIcon}>🔒</Text>
              <TextInput
                style={styles.input}
                placeholder="Minimum 6 caractères"
                placeholderTextColor="#C4B5AF"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
                <Text style={styles.eyeIcon}>{showPassword ? "🙈" : "👁️"}</Text>
              </TouchableOpacity>
            </View>
            {password.length > 0 && (
              <View style={styles.pwStrengthRow}>
                {[0, 1, 2, 3].map((i) => (
                  <View key={i} style={[styles.pwBar, { backgroundColor: i < pwAnalysis.score ? pwColors[pwAnalysis.strength] : "#EBD9CF" }]} />
                ))}
                <Text style={[styles.pwLabel, { color: pwColors[pwAnalysis.strength] }]}>{pwLabels[pwAnalysis.strength]}</Text>
              </View>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Confirmer le mot de passe</Text>
            <View style={[styles.inputBox, confirm.length > 0 ? { borderColor: confirm === password ? "#16A34A" : "#DC2626" } : {}]}>
              <Text style={styles.inputIcon}>🔐</Text>
              <TextInput
                style={styles.input}
                placeholder="Répète ton mot de passe"
                placeholderTextColor="#C4B5AF"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry={!showPassword}
              />
              {confirm.length > 0 && <Text style={{ fontSize: 16 }}>{confirm === password ? "✅" : "❌"}</Text>}
            </View>
          </View>
        </View>

        <Animated.View style={{ transform: [{ scale: btnScale }] }}>
          <TouchableOpacity
            style={[styles.btnPrimary, loading && styles.btnLoading]}
            onPress={handleReset}
            disabled={loading}
          >
            <Text style={styles.btnText}>{loading ? "Mise à jour..." : "Enregistrer →"}</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF8F0" },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  bgCircle1: { position: "absolute", width: 250, height: 250, borderRadius: 125, backgroundColor: "#E8500A08", top: -60, right: -60 },
  header: { paddingTop: 56, marginBottom: 24 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#E8500A", alignItems: "center", justifyContent: "center" },
  logoEmoji: { fontSize: 20 },
  logoText: { fontSize: 22, fontWeight: "900", color: "#1C1412", letterSpacing: -0.5 },
  orange: { color: "#E8500A" },
  titleBlock: { marginBottom: 28 },
  titleAccentLine: { width: 40, height: 3, borderRadius: 2, backgroundColor: "#E8500A", marginTop: 10 },
  title: { fontSize: 26, fontWeight: "900", color: "#1C1412", marginBottom: 6 },
  sub: { fontSize: 14, color: "#9B8E88", lineHeight: 20 },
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
  btnPrimary: { backgroundColor: "#E8500A", borderRadius: 18, padding: 18, alignItems: "center", shadowColor: "#E8500A", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 20, marginBottom: 20 },
  btnLoading: { opacity: 0.7 },
  btnText: { color: "white", fontSize: 16, fontWeight: "800" },
});
