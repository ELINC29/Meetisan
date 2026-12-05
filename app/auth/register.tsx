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
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../src/lib/supabase";
import {
  analyzePassword,
  isValidEmail,
  isIvorianPhone,
  normalizeIvorianPhone,
} from "../../src/lib/validation";
import { LiquidColors, LiquidShadows, Radius, Spacing, Typography } from "../../src/design/tokens";
import { FontFamilies, useLiquidFonts } from "../../src/design/fonts";
import { LiquidButton, LiquidInput } from "../../src/design/components";

const villes = [
  "Abidjan",
  "Bouaké",
  "Yamoussoukro",
  "Daloa",
  "San-Pédro",
  "Korhogo",
  "Man",
  "Gagnoa",
];

const quartiers: { [key: string]: string[] } = {
  Abidjan: [
    "Cocody",
    "Plateau",
    "Marcory",
    "Yopougon",
    "Abobo",
    "Adjamé",
    "Koumassi",
    "Port-Bouët",
    "Treichville",
    "Attécoubé",
    "Angré",
    "2 Plateaux",
    "Riviera",
    "Bingerville",
    "Songon",
  ],
  Bouaké: ["Belleville", "Air France", "N'Gattakro", "Sokoura"],
  Yamoussoukro: ["Centre", "Dioulakro", "Morofé", "Habitat"],
  Daloa: ["Centre", "Lobia", "Orly", "Tazibouo"],
  "San-Pédro": ["Centre", "Bardo", "Cité", "Palmeraie"],
  Korhogo: ["Centre", "Koko", "Sorokarta"],
  Man: ["Centre", "Libreville", "Domoraud"],
  Gagnoa: ["Centre", "Dioulabougou", "Gnagbodougnoa"],
};

const categories = [
  "🏗️ Maçon",
  "🔧 Plombier",
  "⚡ Électricien",
  "🪟 Vitrier",
  "🎨 Peintre",
  "🔩 Serrurier",
  "🔧 Mécanicien auto",
  "🏍️ Mécanicien moto",
  "❄️ Frigoriste",
  "📱 Technicien téléphone",
  "💇 Coiffeuse",
  "💆 Esthéticienne",
  "💄 Maquilleuse",
  "👨‍🍳 Cuisinier",
  "🎂 Pâtissier",
  "🥘 Traiteur",
];

const pwColors: Record<string, string> = {
  weak: LiquidColors.error,
  medium: "#e8c97a",
  strong: LiquidColors.success,
  very_strong: LiquidColors.success,
};
const pwLabels: Record<string, string> = {
  weak: "Faible",
  medium: "Moyen",
  strong: "Fort",
  very_strong: "Très fort",
};

export default function Register() {
  const router = useRouter();
  const { type } = useLocalSearchParams();
  const isArtisan = type === "artisan";
  useLiquidFonts();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [category, setCategory] = useState("");
  const [ville, setVille] = useState("Abidjan");
  const [quartier, setQuartier] = useState("");
  const [precision, setPrecision] = useState("");
  const [loading, setLoading] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const emailError = email.length > 0 && !isValidEmail(email) ? "Email invalide" : null;
  const phoneError = phone.length > 3 && !isIvorianPhone(phone) ? "Format ivoirien requis (ex: 07 12 34 56 78)" : null;
  const confirmError = confirm.length > 0 && confirm !== password ? "Les mots de passe ne correspondent pas" : null;
  const pwAnalysis = analyzePassword(password);

  const btnScale = useRef(new Animated.Value(1)).current;
  const pressBtnIn = () => Animated.spring(btnScale, { toValue: 0.96, useNativeDriver: true }).start();
  const pressBtnOut = () => Animated.spring(btnScale, { toValue: 1, useNativeDriver: true }).start();

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !phone.trim() || !password) {
      Alert.alert("Erreur", "Remplis tous les champs !");
      return;
    }
    if (!isValidEmail(email)) {
      Alert.alert("Erreur", "Adresse email invalide !");
      return;
    }
    if (!isIvorianPhone(phone)) {
      Alert.alert("Erreur", "Numéro ivoirien invalide (ex: 07 12 34 56 78) !");
      return;
    }
    if (password !== confirm) {
      Alert.alert("Erreur", "Les mots de passe ne correspondent pas !");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Erreur", "Le mot de passe doit comporter au moins 6 caractères !");
      return;
    }
    if (isArtisan && !category) {
      Alert.alert("Erreur", "Choisis ton métier !");
      return;
    }
    if (!quartier) {
      Alert.alert("Erreur", "Choisis ton quartier !");
      return;
    }
    if (!acceptedTerms) {
      Alert.alert("Erreur", "Tu dois accepter les conditions d'utilisation !");
      return;
    }

    setLoading(true);

    try {
      const cleanedEmail = email.trim().toLowerCase();
      const cleanedPhone = normalizeIvorianPhone(phone) ?? phone.replace(/\s/g, "").trim();
      const cleanedName = name.trim();
      const cleanedPrecision = precision.trim();

      const { data, error } = await supabase.auth.signUp({
        email: cleanedEmail,
        password,
        options: {
          data: {
            type: isArtisan ? "artisan" : "client",
            full_name: cleanedName,
            phone: cleanedPhone,
            city: ville,
            quartier,
            address_precision: cleanedPrecision.length > 0 ? cleanedPrecision : "",
            category_label: isArtisan ? category : "",
          },
        },
      });

      if (error) throw error;
      if (!data.user) throw new Error("Compte non créé !");

      if (isArtisan) {
        const cleanCategory = category.replace(/^[^\s]+\s/, "").trim();

        const { data: subcategory, error: subError } = await supabase
          .from("subcategories")
          .select("id, category_id, name")
          .ilike("name", cleanCategory)
          .single();

        if (subError || !subcategory) {
          throw new Error("Métier non trouvé en base !");
        }

        const { error: artisanUpdateError } = await supabase
          .from("artisans")
          .update({
            full_name: cleanedName,
            phone: cleanedPhone,
            city: ville,
            quartier,
            address_precision: cleanedPrecision.length > 0 ? cleanedPrecision : "",
            subcategory_id: subcategory.id,
            category_id: subcategory.category_id,
          })
          .eq("user_id", data.user.id);

        if (artisanUpdateError) {
          throw new Error("Impossible de finaliser le métier artisan : " + artisanUpdateError.message);
        }

        if (data.session) {
          router.replace("/auth/verify");
        } else {
          router.replace(`/auth/email-verify?email=${encodeURIComponent(cleanedEmail)}&type=artisan`);
        }
      } else {
        if (data.session) {
          router.replace("/(tabs)/home");
        } else {
          router.replace(`/auth/email-verify?email=${encodeURIComponent(cleanedEmail)}&type=client`);
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Une erreur est survenue.";
      Alert.alert("Erreur", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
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

          {/* Title */}
          <View style={styles.titleBlock}>
            <Text style={styles.overline}>
              {isArtisan ? "INSCRIPTION ARTISAN" : "INSCRIPTION CLIENT"}
            </Text>
            <Text style={styles.title}>
              {isArtisan ? "Rejoins-nous" : "Crée ton compte"}
            </Text>
            <Text style={styles.subtitle}>
              {isArtisan
                ? "Commence à recevoir des missions dès aujourd'hui"
                : "Trouve ton artisan en quelques secondes"}
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <LiquidInput
              label="Nom complet"
              value={name}
              onChangeText={setName}
              icon="👤"
              placeholder="Kouassi Bamba"
              dark
            />

            <LiquidInput
              label="Adresse email"
              value={email}
              onChangeText={setEmail}
              icon="✉️"
              placeholder="exemple@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              error={emailError ?? undefined}
              dark
            />

            <LiquidInput
              label="Numéro de téléphone"
              value={phone}
              onChangeText={setPhone}
              icon="📱"
              placeholder="07 XX XX XX XX"
              keyboardType="phone-pad"
              maxLength={16}
              error={phoneError ?? undefined}
              dark
            />

            {/* Ville selector */}
            <View style={styles.selectorGroup}>
              <Text style={styles.selectorLabel}>Ville</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                {villes.map((v) => (
                  <TouchableOpacity
                    key={v}
                    style={[styles.chip, ville === v && styles.chipActive]}
                    onPress={() => { setVille(v); setQuartier(""); setPrecision(""); }}
                  >
                    <Text style={[styles.chipText, ville === v && styles.chipTextActive]}>
                      📍 {v}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Quartier selector */}
            {ville ? (
              <View style={styles.selectorGroup}>
                <Text style={styles.selectorLabel}>Quartier</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                  {(quartiers[ville] || []).map((q) => (
                    <TouchableOpacity
                      key={q}
                      style={[styles.chip, quartier === q && styles.chipActive]}
                      onPress={() => { setQuartier(q); setPrecision(""); }}
                    >
                      <Text style={[styles.chipText, quartier === q && styles.chipTextActive]}>{q}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Précision */}
            {quartier !== "" ? (
              <LiquidInput
                label="Précision du lieu"
                value={precision}
                onChangeText={setPrecision}
                icon="📌"
                placeholder="Ex: Maroc Antenne, près du carrefour..."
                dark
              />
            ) : null}

            {/* Métier artisan */}
            {isArtisan ? (
              <View style={styles.selectorGroup}>
                <Text style={styles.selectorLabel}>Ton métier</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                  {categories.map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.chip, category === cat && styles.chipActive]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>{cat}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Password */}
            <View>
              <LiquidInput
                label="Mot de passe"
                value={password}
                onChangeText={setPassword}
                icon="🔒"
                rightIcon={showPassword ? "🙈" : "👁️"}
                onRightIconPress={() => setShowPassword((p) => !p)}
                placeholder="Minimum 6 caractères"
                secureTextEntry={!showPassword}
                dark
              />
              {password.length > 0 ? (
                <View style={styles.pwRow}>
                  {[0, 1, 2, 3].map((i) => (
                    <View
                      key={i}
                      style={[
                        styles.pwBar,
                        { backgroundColor: i < pwAnalysis.score ? pwColors[pwAnalysis.strength] : LiquidColors.separator },
                      ]}
                    />
                  ))}
                  <Text style={[styles.pwLabel, { color: pwColors[pwAnalysis.strength] }]}>
                    {pwLabels[pwAnalysis.strength]}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Confirm password */}
            <View style={styles.confirmWrapper}>
              <Text style={styles.selectorLabel}>Confirmer le mot de passe</Text>
              <View style={[styles.confirmRow, confirm.length > 0 && { borderColor: confirm === password ? LiquidColors.success : LiquidColors.error }]}>
                <Text style={styles.confirmIcon}>🔐</Text>
                <TextInput
                  style={styles.confirmInput}
                  placeholder="Répète ton mot de passe"
                  placeholderTextColor="rgba(245,240,232,0.3)"
                  value={confirm}
                  onChangeText={setConfirm}
                  secureTextEntry={!showPassword}
                />
                {confirm.length > 0 ? (
                  <Text style={{ fontSize: 16 }}>{confirm === password ? "✅" : "❌"}</Text>
                ) : null}
              </View>
              {confirmError ? <Text style={styles.fieldError}>{confirmError}</Text> : null}
            </View>
          </View>

          {/* Terms */}
          <TouchableOpacity style={styles.termsRow} onPress={() => setAcceptedTerms((v) => !v)} activeOpacity={0.7}>
            <View style={[styles.checkbox, acceptedTerms && styles.checkboxActive]}>
              {acceptedTerms ? <Text style={styles.checkmark}>✓</Text> : null}
            </View>
            <Text style={styles.termsText}>
              J'accepte les{" "}
              <Text style={styles.link}>Conditions d'utilisation</Text>
            </Text>
          </TouchableOpacity>

          {/* CTA */}
          <Animated.View style={{ transform: [{ scale: btnScale }] }}>
            <TouchableOpacity
              style={[styles.ctaBtn, loading && styles.ctaBtnLoading]}
              onPress={handleRegister}
              onPressIn={pressBtnIn}
              onPressOut={pressBtnOut}
              activeOpacity={1}
              disabled={loading}
            >
              <Text style={styles.ctaBtnText}>
                {loading ? "Création du compte..." : "Créer mon compte →"}
              </Text>
            </TouchableOpacity>
          </Animated.View>

          <View style={styles.switchType}>
            <Text style={styles.switchText}>Déjà un compte ? </Text>
            <TouchableOpacity
              onPress={() => router.replace(`/auth/login?type=${isArtisan ? "artisan" : "client"}`)}
            >
              <Text style={styles.switchLink}>Se connecter →</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: Spacing[10] }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: LiquidColors.forest },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: Spacing[6], paddingBottom: Spacing[10] },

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

  header: {
    paddingTop: Spacing[5],
    marginBottom: Spacing[6],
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

  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing[3],
    marginBottom: Spacing[6],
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

  titleBlock: { marginBottom: Spacing[6] },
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
    fontSize: Typography.size['7xl'],
    fontFamily: FontFamilies.displayBold,
    letterSpacing: -1,
    lineHeight: Typography.size['7xl'] * 1.05,
    marginBottom: Spacing[2],
  },
  subtitle: {
    color: LiquidColors.muted,
    fontSize: Typography.size.md,
    fontFamily: FontFamilies.bodyRegular,
    lineHeight: Typography.size.md * 1.6,
  },

  form: { gap: Spacing[4], marginBottom: Spacing[4] },

  selectorGroup: { gap: Spacing[1] + 2 },
  selectorLabel: {
    fontSize: Typography.size.xs,
    fontFamily: FontFamilies.bodyExtraBold,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: LiquidColors.muted,
    marginBottom: 2,
  },
  chipScroll: { flexGrow: 0 },
  chip: {
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2],
    borderRadius: Radius.full,
    backgroundColor: LiquidColors.glass,
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
    marginRight: Spacing[2],
  },
  chipActive: {
    backgroundColor: "rgba(196,152,42,0.2)",
    borderColor: LiquidColors.gold,
  },
  chipText: {
    color: LiquidColors.muted,
    fontFamily: FontFamilies.bodySemiBold,
    fontSize: Typography.size.base,
  },
  chipTextActive: { color: LiquidColors.goldLight },

  pwRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: Spacing[2] },
  pwBar: { flex: 1, height: 3, borderRadius: 2 },
  pwLabel: { fontSize: Typography.size.xs, fontFamily: FontFamilies.bodySemiBold, marginLeft: 4 },

  confirmWrapper: { gap: Spacing[1] + 2 },
  confirmRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: LiquidColors.glassBorder,
    backgroundColor: "rgba(10,61,46,0.4)",
    paddingHorizontal: Spacing[4],
    paddingVertical: Spacing[3],
    gap: Spacing[2],
  },
  confirmIcon: { fontSize: 18 },
  confirmInput: {
    flex: 1,
    fontSize: Typography.size.lg,
    fontFamily: FontFamilies.bodyRegular,
    color: LiquidColors.cream,
    paddingVertical: 0,
  },
  fieldError: {
    fontSize: Typography.size.xs,
    color: LiquidColors.error,
    fontFamily: FontFamilies.bodyMedium,
    marginTop: 2,
  },

  termsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing[3],
    marginBottom: Spacing[5],
    paddingHorizontal: 4,
  },
  termsText: {
    flex: 1,
    color: LiquidColors.muted,
    fontSize: Typography.size.base,
    fontFamily: FontFamilies.bodyRegular,
    lineHeight: Typography.size.base * 1.6,
  },
  link: { color: LiquidColors.goldLight, fontFamily: FontFamilies.bodyBold },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: LiquidColors.glassBorder,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: LiquidColors.glass,
  },
  checkboxActive: {
    backgroundColor: LiquidColors.gold,
    borderColor: LiquidColors.gold,
  },
  checkmark: {
    color: LiquidColors.forest,
    fontSize: Typography.size.base,
    fontFamily: FontFamilies.bodyExtraBold,
  },

  ctaBtn: {
    backgroundColor: LiquidColors.gold,
    borderRadius: Radius['2xl'],
    paddingVertical: Spacing[4],
    alignItems: "center",
    marginBottom: Spacing[5],
    ...LiquidShadows.gold,
  },
  ctaBtnLoading: { opacity: 0.7 },
  ctaBtnText: {
    color: LiquidColors.forest,
    fontSize: Typography.size.xl,
    fontFamily: FontFamilies.bodyExtraBold,
    letterSpacing: 0.3,
  },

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
