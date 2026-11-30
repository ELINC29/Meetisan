import { useLocalSearchParams, useRouter } from "expo-router";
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

export default function Login() {
  const router = useRouter();
  const { type } = useLocalSearchParams();
  const isArtisan = type === "artisan";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const btnScale = useRef(new Animated.Value(1)).current;

  const pressBtnIn = () => {
    Animated.spring(btnScale, {
      toValue: 0.96,
      useNativeDriver: true,
    }).start();
  };

  const pressBtnOut = () => {
    Animated.spring(btnScale, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Erreur", "Remplis tous les champs !");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        throw new Error("Email ou mot de passe incorrect !");
      }

      if (!data.user) {
        throw new Error("Utilisateur introuvable.");
      }

      const userId = data.user.id;

      const { data: artisanData, error: artisanError } = await supabase
        .from("artisans")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (artisanError) throw artisanError;

      if (artisanData) {
        router.replace("/(artisan)/dashboard");
        return;
      }

      const { data: clientData, error: clientError } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", userId)
        .maybeSingle();

      if (clientError) throw clientError;

      if (clientData) {
        router.replace("/(tabs)/home");
        return;
      }

      Alert.alert(
        "Profil introuvable",
        "Ton compte existe dans Auth mais aucun profil client ou artisan n’a été trouvé."
      );
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Impossible de se connecter.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.bgCircle1} />
        <View style={styles.bgCircle2} />

        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>

          <View
            style={[
              styles.typeBadge,
              isArtisan ? styles.typeBadgeArtisan : styles.typeBadgeClient,
            ]}
          >
            <Text
              style={[
                styles.typeBadgeText,
                isArtisan
                  ? styles.typeBadgeTextArtisan
                  : styles.typeBadgeTextClient,
              ]}
            >
              {isArtisan ? "🔧 Espace Artisan" : "🔍 Espace Client"}
            </Text>
          </View>
        </View>

        <View style={styles.logoRow}>
          <View style={styles.logoBox}>
            <Text style={styles.logoEmoji}>👷</Text>
          </View>
          <Text style={styles.logoText}>
            MEE<Text style={styles.orange}>TISAN</Text>
          </Text>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>
            {isArtisan ? "Bon retour ! 🔧" : "Bon retour ! 👋"}
          </Text>
          <Text style={styles.sub}>
            {isArtisan
              ? "Connecte-toi pour gérer tes missions"
              : "Connecte-toi pour trouver ton artisan"}
          </Text>
          <View
            style={[
              styles.titleAccentLine,
              { backgroundColor: isArtisan ? "#1C0A00" : "#E8500A" },
            ]}
          />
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

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mot de passe</Text>
            <View style={styles.inputBox}>
              <Text style={styles.inputIcon}>🔒</Text>
              <TextInput
                style={styles.input}
                placeholder="Ton mot de passe"
                placeholderTextColor="#C4B5AF"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
                <Text style={styles.eyeIcon}>
                  {showPassword ? "🙈" : "👁️"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.forgotBtn}
          onPress={() => router.push("/auth/forgot-password")}
        >
          <Text style={[styles.forgotText, isArtisan && { color: "#1C0A00" }]}>
            Mot de passe oublié ?
          </Text>
        </TouchableOpacity>

        <Animated.View style={{ transform: [{ scale: btnScale }] }}>
          <TouchableOpacity
            style={[
              styles.btnPrimary,
              loading && styles.btnLoading,
              isArtisan && styles.btnArtisan,
            ]}
            onPress={handleLogin}
            onPressIn={pressBtnIn}
            onPressOut={pressBtnOut}
            activeOpacity={1}
            disabled={loading}
          >
            <Text style={styles.btnText}>
              {loading ? "Connexion..." : "Se connecter →"}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <View style={styles.separator}>
          <View style={styles.sepLine} />
          <Text style={styles.sepText}>ou</Text>
          <View style={styles.sepLine} />
        </View>

        <TouchableOpacity
          style={[
            styles.btnSecondary,
            isArtisan && styles.btnSecondaryArtisan,
          ]}
          onPress={() =>
            router.push(`/auth/register?type=${isArtisan ? "artisan" : "client"}`)
          }
        >
          <Text
            style={[
              styles.btnSecondaryText,
              isArtisan && styles.btnSecondaryTextArtisan,
            ]}
          >
            Pas de compte ? S'inscrire
          </Text>
        </TouchableOpacity>

        <View style={styles.switchType}>
          <Text style={styles.switchText}>
            {isArtisan ? "Tu cherches un artisan ? " : "Tu es artisan ? "}
          </Text>
          <TouchableOpacity
            onPress={() =>
              router.replace(
                `/auth/login?type=${isArtisan ? "client" : "artisan"}`
              )
            }
          >
            <Text style={styles.switchLink}>
              {isArtisan ? "Espace client →" : "Espace artisan →"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF8F0" },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  bgCircle1: {
    position: "absolute",
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: "#E8500A08",
    top: -60,
    right: -60,
  },
  bgCircle2: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "#F59E0B06",
    bottom: 80,
    left: -50,
  },
  header: {
    paddingTop: 56,
    marginBottom: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#EBD9CF",
  },
  backArrow: { fontSize: 18, color: "#1C1412" },
  typeBadge: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  typeBadgeClient: {
    backgroundColor: "#FFF3EC",
    borderWidth: 1.5,
    borderColor: "#E8500A40",
  },
  typeBadgeArtisan: {
    backgroundColor: "#1C0A00",
    borderWidth: 1.5,
    borderColor: "#1C0A00",
  },
  typeBadgeText: { fontSize: 12, fontWeight: "800" },
  typeBadgeTextClient: { color: "#E8500A" },
  typeBadgeTextArtisan: { color: "white" },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 24,
  },
  logoBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#E8500A",
    alignItems: "center",
    justifyContent: "center",
  },
  logoEmoji: { fontSize: 20 },
  logoText: {
    fontSize: 22,
    fontWeight: "900",
    color: "#1C1412",
    letterSpacing: -0.5,
  },
  orange: { color: "#E8500A" },
  titleBlock: { marginBottom: 28 },
  titleAccentLine: { width: 40, height: 3, borderRadius: 2, marginTop: 10 },
  title: { fontSize: 28, fontWeight: "900", color: "#1C1412", marginBottom: 6 },
  sub: { fontSize: 14, color: "#9B8E88", fontWeight: "500" },
  form: { gap: 16, marginBottom: 24 },
  inputGroup: { gap: 8 },
  label: { fontSize: 13, fontWeight: "700", color: "#1C1412" },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#EBD9CF",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  inputIcon: { fontSize: 18 },
  input: { flex: 1, fontSize: 15, color: "#1C1412", fontWeight: "500" },
  eyeIcon: { fontSize: 18 },
  btnPrimary: {
    backgroundColor: "#E8500A",
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    shadowColor: "#E8500A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    marginBottom: 20,
  },
  btnArtisan: { backgroundColor: "#1C0A00", shadowColor: "#1C0A00" },
  btnLoading: { opacity: 0.7 },
  btnText: { color: "white", fontSize: 16, fontWeight: "800", letterSpacing: 0.3 },
  separator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  sepLine: { flex: 1, height: 1, backgroundColor: "#EBD9CF" },
  sepText: { fontSize: 13, color: "#9B8E88", fontWeight: "600" },
  btnSecondary: {
    backgroundColor: "white",
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E8500A",
    marginBottom: 16,
  },
  btnSecondaryArtisan: { borderColor: "#1C0A00" },
  btnSecondaryText: { color: "#E8500A", fontSize: 15, fontWeight: "800" },
  btnSecondaryTextArtisan: { color: "#1C0A00" },
  switchType: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  switchText: { color: "#7B6F6A", fontSize: 14, fontWeight: "500" },
  switchLink: { color: "#E8500A", fontSize: 14, fontWeight: "800" },
  forgotBtn: { alignItems: "flex-end", marginTop: -8, marginBottom: 16 },
  forgotText: { color: "#E8500A", fontSize: 13, fontWeight: "700" },
});