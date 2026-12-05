import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../src/lib/supabase";
import { LiquidColors, LiquidShadows, Radius, Spacing, Typography } from "../../src/design/tokens";
import { FontFamilies, useLiquidFonts } from "../../src/design/fonts";
import { LiquidButton, LiquidInput } from "../../src/design/components";

export default function Login() {
  const router = useRouter();
  const { type } = useLocalSearchParams();
  const isArtisan = type === "artisan";
  const fontsLoaded = useLiquidFonts();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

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
        "Ton compte existe dans Auth mais aucun profil client ou artisan n'a été trouvé."
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Impossible de se connecter.";
      Alert.alert("Erreur", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Background decorative orbs */}
          <View style={styles.orb1} />
          <View style={styles.orb2} />

          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Text style={styles.backArrow}>←</Text>
            </TouchableOpacity>

            <View style={[styles.typeBadge, isArtisan ? styles.typeBadgeArtisan : styles.typeBadgeClient]}>
              <Text style={styles.typeBadgeText}>
                {isArtisan ? "Espace Artisan" : "Espace Client"}
              </Text>
            </View>
          </View>

          {/* Logo */}
          <View style={styles.logoRow}>
            <View style={styles.logoBox}>
              <Text style={styles.logoLetter}>M</Text>
            </View>
            <View>
              <Text style={styles.logoText}>MEETISAN</Text>
              <Text style={styles.logoTagline}>Artisans de confiance</Text>
            </View>
          </View>

          {/* Title block */}
          <View style={styles.titleBlock}>
            <Text style={styles.overline}>
              {isArtisan ? "ESPACE ARTISAN" : "ESPACE CLIENT"}
            </Text>
            <Text style={styles.title}>Bon retour</Text>
            <Text style={styles.subtitle}>
              {isArtisan
                ? "Connecte-toi pour gérer tes missions"
                : "Connecte-toi pour trouver ton artisan"}
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <LiquidInput
              label="Adresse email"
              value={email}
              onChangeText={setEmail}
              icon="✉️"
              placeholder="exemple@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              dark
            />

            <LiquidInput
              label="Mot de passe"
              value={password}
              onChangeText={setPassword}
              icon="🔒"
              rightIcon={showPassword ? "🙈" : "👁️"}
              onRightIconPress={() => setShowPassword((p) => !p)}
              placeholder="Ton mot de passe"
              secureTextEntry={!showPassword}
              dark
            />
          </View>

          <TouchableOpacity
            style={styles.forgotBtn}
            onPress={() => router.push("/auth/forgot-password")}
          >
            <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
          </TouchableOpacity>

          <LiquidButton
            label={loading ? "Connexion..." : "Se connecter →"}
            onPress={handleLogin}
            variant="gold"
            loading={loading}
            style={styles.ctaBtn}
          />

          <View style={styles.separator}>
            <View style={styles.sepLine} />
            <Text style={styles.sepText}>ou</Text>
            <View style={styles.sepLine} />
          </View>

          <LiquidButton
            label="Pas de compte ? S'inscrire"
            onPress={() =>
              router.push(`/auth/register?type=${isArtisan ? "artisan" : "client"}`)
            }
            variant="outline"
            style={styles.registerBtn}
          />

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LiquidColors.forest },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing[6],
    paddingBottom: Spacing[10],
    flexGrow: 1,
  },

  /* Decorative background */
  orb1: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "rgba(10,61,46,0.4)",
    top: -100,
    right: -100,
  },
  orb2: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(196,152,42,0.06)",
    bottom: 100,
    left: -80,
  },

  /* Header */
  header: {
    paddingTop: Spacing[5],
    marginBottom: Spacing[8],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.lg,
    backgroundColor: LiquidColors.glass,
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: { fontSize: 18, color: LiquidColors.cream },
  typeBadge: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[1] + 2,
    borderWidth: 1,
  },
  typeBadgeClient: {
    backgroundColor: "rgba(196,152,42,0.1)",
    borderColor: LiquidColors.goldBorder,
  },
  typeBadgeArtisan: {
    backgroundColor: LiquidColors.glass,
    borderColor: LiquidColors.glassBorder,
  },
  typeBadgeText: {
    color: LiquidColors.goldLight,
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },

  /* Logo */
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing[3],
    marginBottom: Spacing[8],
  },
  logoBox: {
    width: 48,
    height: 48,
    borderRadius: Radius.lg,
    backgroundColor: LiquidColors.gold,
    alignItems: "center",
    justifyContent: "center",
    ...LiquidShadows.goldGlow,
  },
  logoLetter: {
    color: LiquidColors.forest,
    fontSize: Typography.size['4xl'],
    fontFamily: FontFamilies.displayBold,
  },
  logoText: {
    color: LiquidColors.cream,
    fontSize: Typography.size['3xl'],
    fontFamily: FontFamilies.displayBold,
    letterSpacing: 2,
  },
  logoTagline: {
    color: LiquidColors.muted,
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyMedium,
    letterSpacing: 1,
  },

  /* Title */
  titleBlock: { marginBottom: Spacing[8] },
  overline: {
    color: LiquidColors.gold,
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    letterSpacing: 2,
    textTransform: "uppercase",
    marginBottom: Spacing[2],
  },
  title: {
    color: LiquidColors.cream,
    fontSize: Typography.size['8xl'],
    fontFamily: FontFamilies.displayBold,
    letterSpacing: -1,
    lineHeight: Typography.size['8xl'] * 1.05,
    marginBottom: Spacing[2],
  },
  subtitle: {
    color: LiquidColors.muted,
    fontSize: Typography.size.md,
    fontFamily: FontFamilies.bodyRegular,
    lineHeight: Typography.size.md * 1.6,
  },

  /* Form */
  form: { gap: Spacing[4], marginBottom: Spacing[3] },

  /* Forgot */
  forgotBtn: { alignItems: "flex-end", marginBottom: Spacing[5] },
  forgotText: {
    color: LiquidColors.gold,
    fontSize: Typography.size.base,
    fontFamily: FontFamilies.bodySemiBold,
  },

  /* CTA */
  ctaBtn: { marginBottom: Spacing[5] },

  /* Separator */
  separator: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing[3],
    marginBottom: Spacing[5],
  },
  sepLine: { flex: 1, height: 1, backgroundColor: LiquidColors.separator },
  sepText: {
    color: LiquidColors.muted,
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodySemiBold,
  },

  /* Register */
  registerBtn: { marginBottom: Spacing[5] },

  /* Switch */
  switchType: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  switchText: {
    color: LiquidColors.muted,
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyRegular,
  },
  switchLink: {
    color: LiquidColors.goldLight,
    fontSize: Typography.size.sm,
    fontFamily: FontFamilies.bodyBold,
  },
});
