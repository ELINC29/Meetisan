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
import {
  analyzePassword,
  isValidEmail,
  isIvorianPhone,
  normalizeIvorianPhone,
} from "../../src/lib/validation";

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

export default function Register() {
  const router = useRouter();
  const { type } = useLocalSearchParams();
  const isArtisan = type === "artisan";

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

  // Validation temps réel
  const emailError = email.length > 0 && !isValidEmail(email) ? "Email invalide" : null;
  const phoneError = phone.length > 3 && !isIvorianPhone(phone) ? "Format ivoirien requis (ex: 07 12 34 56 78)" : null;
  const confirmError = confirm.length > 0 && confirm !== password ? "Les mots de passe ne correspondent pas" : null;
  const pwAnalysis = analyzePassword(password);
  const pwColors = { weak: "#DC2626", medium: "#F59E0B", strong: "#16A34A", very_strong: "#059669" };
  const pwLabels = { weak: "Faible", medium: "Moyen", strong: "Fort", very_strong: "Très fort" };

  const btnScale = useRef(new Animated.Value(1)).current;

  const pressBtnIn = () =>
    Animated.spring(btnScale, {
      toValue: 0.96,
      useNativeDriver: true,
    }).start();

  const pressBtnOut = () =>
    Animated.spring(btnScale, {
      toValue: 1,
      useNativeDriver: true,
    }).start();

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
            address_precision:
              cleanedPrecision.length > 0 ? cleanedPrecision : "",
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

        // Le trigger handle_new_user crée la ligne artisans immédiatement après auth.signUp
        // — sleep(1200) supprimé (race condition corrigée côté DB)
        const { error: artisanUpdateError } = await supabase
          .from("artisans")
          .update({
            full_name: cleanedName,
            phone: cleanedPhone,
            city: ville,
            quartier,
            address_precision:
              cleanedPrecision.length > 0 ? cleanedPrecision : "",
            subcategory_id: subcategory.id,
            category_id: subcategory.category_id,
          })
          .eq("user_id", data.user.id);

        if (artisanUpdateError) {
          throw new Error(
            "Impossible de finaliser le métier artisan : " +
              artisanUpdateError.message
          );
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
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Une erreur est survenue.");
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
            {isArtisan ? "Rejoins MEETISAN 🔧" : "Crée ton compte 🎉"}
          </Text>
          <Text style={styles.sub}>
            {isArtisan
              ? "Commence à recevoir des missions dès aujourd'hui"
              : "Trouve ton artisan en quelques secondes"}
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
            <Text style={styles.label}>Nom complet</Text>
            <View style={styles.inputBox}>
              <Text style={styles.inputIcon}>👤</Text>
              <TextInput
                style={styles.input}
                placeholder="Kouassi Bamba"
                placeholderTextColor="#C4B5AF"
                value={name}
                onChangeText={setName}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Adresse email</Text>
            <View style={[styles.inputBox, emailError ? { borderColor: "#DC2626" } : email.length > 3 && !emailError ? { borderColor: "#16A34A" } : {}]}>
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
            {emailError && <Text style={styles.fieldError}>{emailError}</Text>}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Numéro de téléphone</Text>
            <View style={[styles.inputBox, phoneError ? { borderColor: "#DC2626" } : phone.length > 3 && !phoneError ? { borderColor: "#16A34A" } : {}]}>
              <Text style={styles.inputIcon}>📱</Text>
              <TextInput
                style={styles.input}
                placeholder="07 XX XX XX XX"
                placeholderTextColor="#C4B5AF"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                maxLength={16}
              />
            </View>
            {phoneError && <Text style={styles.fieldError}>{phoneError}</Text>}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Ville</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.catScroll}
            >
              {villes.map((v, i) => (
                <TouchableOpacity
                  key={i}
                  style={[styles.catChip, ville === v && styles.catChipActive]}
                  onPress={() => {
                    setVille(v);
                    setQuartier("");
                    setPrecision("");
                  }}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      ville === v && styles.catChipTextActive,
                    ]}
                  >
                    📍 {v}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {ville && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Quartier</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.catScroll}
              >
                {(quartiers[ville] || []).map((q, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[
                      styles.catChip,
                      quartier === q && styles.catChipActive,
                    ]}
                    onPress={() => {
                      setQuartier(q);
                      setPrecision("");
                    }}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        quartier === q && styles.catChipTextActive,
                      ]}
                    >
                      {q}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {quartier !== "" && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Précision du lieu</Text>
              <View style={styles.inputBox}>
                <Text style={styles.inputIcon}>📌</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: Maroc Antenne, près du carrefour..."
                  placeholderTextColor="#C4B5AF"
                  value={precision}
                  onChangeText={setPrecision}
                />
              </View>
              <Text style={styles.hint}>
                💡 {isArtisan
                  ? "Aide les clients à te localiser"
                  : "Aide l'artisan à te trouver"}
              </Text>
            </View>
          )}

          {isArtisan && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Ton métier</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.catScroll}
              >
                {categories.map((cat, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[
                      styles.catChip,
                      category === cat && styles.catChipActive,
                    ]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        category === cat && styles.catChipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mot de passe</Text>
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
            <View
              style={[
                styles.inputBox,
                confirm.length > 0 && {
                  borderColor: confirm === password ? "#16A34A" : "#DC2626",
                },
              ]}
            >
              <Text style={styles.inputIcon}>🔐</Text>
              <TextInput
                style={styles.input}
                placeholder="Répète ton mot de passe"
                placeholderTextColor="#C4B5AF"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry={!showPassword}
              />
              {confirm.length > 0 && (
                <Text style={{ fontSize: 16 }}>
                  {confirm === password ? "✅" : "❌"}
                </Text>
              )}
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.termsRow} onPress={() => setAcceptedTerms((v) => !v)} activeOpacity={0.7}>
          <View style={[styles.checkbox, acceptedTerms && styles.checkboxActive]}>
            {acceptedTerms && <Text style={styles.checkmark}>✓</Text>}
          </View>
          <Text style={styles.termsText}>
            J'accepte les{" "}
            <Text style={styles.link}>Conditions d'utilisation</Text>
          </Text>
        </TouchableOpacity>

        <Animated.View style={{ transform: [{ scale: btnScale }] }}>
          <TouchableOpacity
            style={[
              styles.btnPrimary,
              loading && styles.btnLoading,
              isArtisan && styles.btnArtisan,
            ]}
            onPress={handleRegister}
            onPressIn={pressBtnIn}
            onPressOut={pressBtnOut}
            activeOpacity={1}
            disabled={loading}
          >
            <Text style={styles.btnText}>
              {loading ? "Création du compte..." : "Créer mon compte 🚀"}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <View style={styles.switchType}>
          <Text style={styles.switchText}>Déjà un compte ? </Text>
          <TouchableOpacity
            onPress={() =>
              router.replace(`/auth/login?type=${isArtisan ? "artisan" : "client"}`)
            }
          >
            <Text style={styles.switchLink}>Se connecter →</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF8F0" },
  content: { paddingHorizontal: 24, paddingBottom: 50 },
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
  typeBadge: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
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
  hint: { fontSize: 11, color: "#9B8E88", marginTop: 2 },
  catScroll: { flexGrow: 0 },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "white",
    borderWidth: 1.5,
    borderColor: "#EBD9CF",
    marginRight: 10,
  },
  catChipActive: { backgroundColor: "#E8500A", borderColor: "#E8500A" },
  catChipText: { color: "#7B6F6A", fontWeight: "700", fontSize: 13 },
  catChipTextActive: { color: "white" },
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
  switchType: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  switchText: { color: "#7B6F6A", fontSize: 14, fontWeight: "500" },
  switchLink: { color: "#E8500A", fontSize: 14, fontWeight: "800" },
  terms: {
    textAlign: "center",
    color: "#9B8E88",
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 10,
  },
  link: { color: "#E8500A", fontWeight: "700" },
  fieldError: { fontSize: 11, color: "#DC2626", fontWeight: "600", marginTop: 2 },
  pwStrengthRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  pwBar: { flex: 1, height: 4, borderRadius: 2 },
  pwLabel: { fontSize: 11, fontWeight: "700", marginLeft: 4 },
  termsRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14, paddingHorizontal: 4 },
  termsText: { flex: 1, color: "#7B6F6A", fontSize: 13, lineHeight: 18 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 2,
    borderColor: "#EBD9CF", alignItems: "center", justifyContent: "center",
    backgroundColor: "white",
  },
  checkboxActive: { backgroundColor: "#E8500A", borderColor: "#E8500A" },
  checkmark: { color: "white", fontSize: 13, fontWeight: "800" },
});