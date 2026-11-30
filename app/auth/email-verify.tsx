import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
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
import { isValidOTP } from "../../src/lib/validation";

const RESEND_COOLDOWN_S = 60;

export default function EmailVerify() {
  const router = useRouter();
  const { email = "", type = "client" } = useLocalSearchParams<{ email: string; type: string }>();

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const startCooldown = () => {
    setCooldown(RESEND_COOLDOWN_S);
    timerRef.current = setInterval(() => {
      setCooldown((s) => {
        if (s <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  };

  const handleVerify = async () => {
    if (!isValidOTP(otp)) {
      Alert.alert("Erreur", "Le code doit comporter 6 chiffres !");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp,
        type: "email",
      });

      if (error) throw error;

      if (type === "artisan") {
        router.replace("/auth/verify");
      } else {
        router.replace("/(tabs)/home");
      }
    } catch (err: unknown) {
      Alert.alert("Code invalide", (err as Error)?.message || "Vérifie le code et réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
      if (error) throw error;
      startCooldown();
      Alert.alert("Envoyé !", "Un nouveau code a été envoyé à ton adresse email.");
    } catch (err: unknown) {
      Alert.alert("Erreur", (err as Error)?.message || "Impossible de renvoyer le code.");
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

        <View style={styles.iconBlock}>
          <Text style={styles.mainIcon}>📧</Text>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>Vérifie ton email</Text>
          <Text style={styles.sub}>
            Un code à 6 chiffres a été envoyé à{"\n"}
            <Text style={styles.emailText}>{email}</Text>
          </Text>
          <View style={styles.titleAccentLine} />
        </View>

        <View style={styles.otpContainer}>
          <TextInput
            style={styles.otpInput}
            value={otp}
            onChangeText={(v) => setOtp(v.replace(/[^0-9]/g, "").slice(0, 6))}
            keyboardType="number-pad"
            placeholder="000000"
            placeholderTextColor="#C4B5AF"
            maxLength={6}
            textContentType="oneTimeCode"
          />
          <Text style={styles.otpHint}>{otp.length}/6 chiffres</Text>
        </View>

        <TouchableOpacity
          style={[styles.btnPrimary, (loading || otp.length < 6) && styles.btnDisabled]}
          onPress={handleVerify}
          disabled={loading || otp.length < 6}
        >
          <Text style={styles.btnText}>{loading ? "Vérification..." : "Confirmer →"}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.resendBtn, cooldown > 0 && styles.resendDisabled]}
          onPress={handleResend}
          disabled={cooldown > 0 || loading}
        >
          <Text style={[styles.resendText, cooldown > 0 && styles.resendTextDisabled]}>
            {cooldown > 0 ? `Renvoyer dans ${cooldown}s` : "Renvoyer le code"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.changeEmailBtn} onPress={() => router.back()}>
          <Text style={styles.changeEmailText}>Changer l'adresse email</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF8F0" },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  bgCircle1: { position: "absolute", width: 250, height: 250, borderRadius: 125, backgroundColor: "#E8500A08", top: -60, right: -60 },
  header: { paddingTop: 56, marginBottom: 16 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#E8500A", alignItems: "center", justifyContent: "center" },
  logoEmoji: { fontSize: 20 },
  logoText: { fontSize: 22, fontWeight: "900", color: "#1C1412", letterSpacing: -0.5 },
  orange: { color: "#E8500A" },
  iconBlock: { alignItems: "center", marginVertical: 20 },
  mainIcon: { fontSize: 56 },
  titleBlock: { marginBottom: 28, alignItems: "center" },
  titleAccentLine: { width: 40, height: 3, borderRadius: 2, backgroundColor: "#E8500A", marginTop: 10 },
  title: { fontSize: 26, fontWeight: "900", color: "#1C1412", marginBottom: 8, textAlign: "center" },
  sub: { fontSize: 14, color: "#7B6F6A", lineHeight: 22, textAlign: "center" },
  emailText: { fontWeight: "800", color: "#1C1412" },
  otpContainer: { alignItems: "center", marginBottom: 24 },
  otpInput: {
    fontSize: 32, fontWeight: "900", color: "#1C1412", letterSpacing: 16,
    backgroundColor: "white", borderRadius: 18, borderWidth: 2, borderColor: "#EBD9CF",
    paddingHorizontal: 24, paddingVertical: 16, textAlign: "center", width: "100%",
  },
  otpHint: { fontSize: 12, color: "#9B8E88", marginTop: 6, fontWeight: "600" },
  btnPrimary: { backgroundColor: "#E8500A", borderRadius: 18, padding: 18, alignItems: "center", shadowColor: "#E8500A", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 20, marginBottom: 16 },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: "white", fontSize: 16, fontWeight: "800" },
  resendBtn: { alignItems: "center", padding: 12, marginBottom: 8 },
  resendDisabled: { opacity: 0.5 },
  resendText: { color: "#E8500A", fontSize: 14, fontWeight: "700" },
  resendTextDisabled: { color: "#9B8E88" },
  changeEmailBtn: { alignItems: "center", padding: 8 },
  changeEmailText: { color: "#7B6F6A", fontSize: 13, fontWeight: "600" },
});
