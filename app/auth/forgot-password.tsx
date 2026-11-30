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
import { isValidEmail } from "../../src/lib/validation";

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const btnScale = useRef(new Animated.Value(1)).current;

  const handleReset = async () => {
    if (!isValidEmail(email)) {
      Alert.alert("Erreur", "Saisis une adresse email valide !");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: "meetisan://auth/reset-password" }
      );

      if (error) throw error;

      setSent(true);
    } catch (err: unknown) {
      Alert.alert("Erreur", (err as Error)?.message || "Impossible d'envoyer l'email.");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.bgCircle1} />
        <View style={styles.successBlock}>
          <Text style={styles.successIcon}>📧</Text>
          <Text style={styles.successTitle}>Email envoyé !</Text>
          <Text style={styles.successSub}>
            Consulte ta boîte mail ({email}) et clique sur le lien pour réinitialiser ton mot de passe.
          </Text>
          <TouchableOpacity style={styles.btnBack} onPress={() => router.back()}>
            <Text style={styles.btnBackText}>← Retour à la connexion</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.bgCircle1} />
        <View style={styles.bgCircle2} />

        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.logoRow}>
          <View style={styles.logoBox}>
            <Text style={styles.logoEmoji}>👷</Text>
          </View>
          <Text style={styles.logoText}>MEE<Text style={styles.orange}>TISAN</Text></Text>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>Mot de passe oublié 🔑</Text>
          <Text style={styles.sub}>Saisis ton email pour recevoir un lien de réinitialisation.</Text>
          <View style={styles.titleAccentLine} />
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Adresse email</Text>
            <View style={styles.inputBox}>
              <Text style={styles.inputIcon}>✉️</Text>
              <TextInput
                style={styles.input}
                placeholder="exemple@gmail.com"
                placeholderTextColor="#C4B5AF"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>
        </View>

        <Animated.View style={{ transform: [{ scale: btnScale }] }}>
          <TouchableOpacity
            style={[styles.btnPrimary, loading && styles.btnLoading]}
            onPress={handleReset}
            disabled={loading}
          >
            <Text style={styles.btnText}>{loading ? "Envoi..." : "Envoyer le lien →"}</Text>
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
  bgCircle2: { position: "absolute", width: 180, height: 180, borderRadius: 90, backgroundColor: "#F59E0B06", bottom: 80, left: -50 },
  header: { paddingTop: 56, marginBottom: 24 },
  backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: "white", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#EBD9CF" },
  backArrow: { fontSize: 18, color: "#1C1412" },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 24 },
  logoBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#E8500A", alignItems: "center", justifyContent: "center" },
  logoEmoji: { fontSize: 20 },
  logoText: { fontSize: 22, fontWeight: "900", color: "#1C1412", letterSpacing: -0.5 },
  orange: { color: "#E8500A" },
  titleBlock: { marginBottom: 32 },
  titleAccentLine: { width: 40, height: 3, borderRadius: 2, backgroundColor: "#E8500A", marginTop: 10 },
  title: { fontSize: 26, fontWeight: "900", color: "#1C1412", marginBottom: 6 },
  sub: { fontSize: 14, color: "#9B8E88", lineHeight: 20 },
  form: { gap: 16, marginBottom: 24 },
  inputGroup: { gap: 8 },
  label: { fontSize: 13, fontWeight: "700", color: "#1C1412" },
  inputBox: { flexDirection: "row", alignItems: "center", backgroundColor: "white", borderRadius: 14, borderWidth: 1.5, borderColor: "#EBD9CF", paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  inputIcon: { fontSize: 18 },
  input: { flex: 1, fontSize: 15, color: "#1C1412", fontWeight: "500" },
  btnPrimary: { backgroundColor: "#E8500A", borderRadius: 18, padding: 18, alignItems: "center", shadowColor: "#E8500A", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 20, marginBottom: 20 },
  btnLoading: { opacity: 0.7 },
  btnText: { color: "white", fontSize: 16, fontWeight: "800" },
  successBlock: { flex: 1, justifyContent: "center", alignItems: "center", paddingTop: 120, gap: 16 },
  successIcon: { fontSize: 56 },
  successTitle: { fontSize: 26, fontWeight: "900", color: "#1C1412" },
  successSub: { fontSize: 14, color: "#7B6F6A", textAlign: "center", lineHeight: 22, paddingHorizontal: 16 },
  btnBack: { marginTop: 16, padding: 14 },
  btnBackText: { color: "#E8500A", fontSize: 15, fontWeight: "800" },
});
