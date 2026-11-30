import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import ErrorState from "../../src/components/ErrorState";
import {
    ActivityIndicator,
    Alert,
    Image,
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

type ArtisanProfile = {
  id: string;
  user_id: string;
  full_name: string | null;
  phone: string | null;
  city: string | null;
  quartier: string | null;
  address_precision: string | null;
  bio: string | null;
  category_id: number | null;
  subcategory_id: number | null;
  avatar_url: string | null;
  is_available: boolean | null;
  base_price: number | null;
};

type Subcategory = {
  id: number;
  name: string;
  category_id: number;
};

export default function EditArtisanProfilePage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [artisanId, setArtisanId] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [ville, setVille] = useState("Abidjan");
  const [quartier, setQuartier] = useState("");
  const [precision, setPrecision] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);
  const [basePrice, setBasePrice] = useState("");

  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<number | null>(null);

  const loadProfile = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erreur", "Utilisateur introuvable.");
        router.back();
        return;
      }

      setUserId(user.id);

      const { data: artisanData, error: artisanError } = await supabase
        .from("artisans")
        .select(`
          id,
          user_id,
          full_name,
          phone,
          city,
          quartier,
          address_precision,
          bio,
          category_id,
          subcategory_id,
          avatar_url,
          is_available,
          base_price
        `)
        .eq("user_id", user.id)
        .maybeSingle();

      if (artisanError) throw artisanError;
      if (!artisanData) {
        Alert.alert("Erreur", "Profil artisan introuvable.");
        router.back();
        return;
      }

      const { data: subData, error: subError } = await supabase
        .from("subcategories")
        .select("id, name, category_id")
        .order("name", { ascending: true });

      if (subError) throw subError;

      const profile = artisanData as ArtisanProfile;

      setArtisanId(profile.id);
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
      setVille(profile.city || "Abidjan");
      setQuartier(profile.quartier || "");
      setPrecision(profile.address_precision || "");
      setBio(profile.bio || "");
      setAvatarUrl(profile.avatar_url || "");
      setIsAvailable(profile.is_available ?? true);
      setBasePrice(
        profile.base_price !== null && profile.base_price !== undefined
          ? String(profile.base_price)
          : ""
      );
      setSelectedSubcategoryId(profile.subcategory_id || null);
      setSubcategories((subData as Subcategory[]) || []);
    } catch (err: any) {
      setError("Impossible de charger le profil. Réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const reload = async () => {
    setLoading(true);
    setError(null);
    await loadProfile();
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const selectedSubcategory = useMemo(() => {
    return subcategories.find((s) => s.id === selectedSubcategoryId) || null;
  }, [subcategories, selectedSubcategoryId]);

  const pickImage = async () => {
    try {
      if (!userId) return;

      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission refusée", "Autorise l’accès aux photos.");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      const uri = asset.uri;

      setUploading(true);

      const response = await fetch(uri);
      const blob = await response.blob();

      const fileExt = uri.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `${userId}/avatar.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("artisan-avatars")
        .upload(filePath, blob, {
          upsert: true,
          contentType: blob.type || `image/${fileExt}`,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("artisan-avatars")
        .getPublicUrl(filePath);

      setAvatarUrl(data.publicUrl);
      Alert.alert("Succès", "Photo mise à jour.");
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Upload impossible.");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!artisanId) {
      Alert.alert("Erreur", "Profil artisan introuvable.");
      return;
    }

    if (!fullName.trim() || !phone.trim()) {
      Alert.alert("Erreur", "Le nom et le téléphone sont obligatoires.");
      return;
    }

    if (!quartier) {
      Alert.alert("Erreur", "Choisis ton quartier.");
      return;
    }

    if (!selectedSubcategory) {
      Alert.alert("Erreur", "Choisis ton métier.");
      return;
    }

    const parsedBasePrice =
      basePrice.trim() === "" ? 0 : Number(basePrice.replace(",", "."));

    if (Number.isNaN(parsedBasePrice) || parsedBasePrice < 0) {
      Alert.alert("Erreur", "Le tarif de base est invalide.");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("artisans")
        .update({
          full_name: fullName.trim(),
          phone: phone.replace(/\s/g, "").trim(),
          city: ville,
          quartier,
          address_precision: precision.trim(),
          bio: bio.trim(),
          subcategory_id: selectedSubcategory.id,
          category_id: selectedSubcategory.category_id,
          avatar_url: avatarUrl.trim(),
          is_available: isAvailable,
          base_price: parsedBasePrice,
        })
        .eq("id", artisanId);

      if (error) throw error;

      Alert.alert("Succès", "Profil mis à jour avec succès.");
      router.back();
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Impossible d’enregistrer.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color="#E85D1F" />
          <Text style={styles.loaderText}>Chargement du profil...</Text>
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
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Text style={styles.backArrow}>←</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Modifier mon profil</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Photo de profil</Text>
            <View style={styles.avatarSection}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarPlaceholderText}>👤</Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.uploadBtn}
                onPress={pickImage}
                disabled={uploading}
              >
                <Text style={styles.uploadBtnText}>
                  {uploading ? "Upload..." : "Changer la photo"}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Nom complet</Text>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Ton nom complet"
              placeholderTextColor="#B2A39A"
            />

            <Text style={styles.label}>Téléphone</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="07 XX XX XX XX"
              placeholderTextColor="#B2A39A"
              keyboardType="phone-pad"
            />

            <Text style={styles.label}>Ville</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.rowScroll}
            >
              {villes.map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.chip, ville === v && styles.chipActive]}
                  onPress={() => {
                    setVille(v);
                    setQuartier("");
                  }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      ville === v && styles.chipTextActive,
                    ]}
                  >
                    {v}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Quartier</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.rowScroll}
            >
              {(quartiers[ville] || []).map((q) => (
                <TouchableOpacity
                  key={q}
                  style={[styles.chip, quartier === q && styles.chipActive]}
                  onPress={() => setQuartier(q)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      quartier === q && styles.chipTextActive,
                    ]}
                  >
                    {q}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Précision du lieu</Text>
            <TextInput
              style={styles.input}
              value={precision}
              onChangeText={setPrecision}
              placeholder="Ex: près du carrefour, en face de..."
              placeholderTextColor="#B2A39A"
            />

            <Text style={styles.label}>Métier</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.rowScroll}
            >
              {subcategories.map((sub) => (
                <TouchableOpacity
                  key={sub.id}
                  style={[
                    styles.chip,
                    selectedSubcategoryId === sub.id && styles.chipActive,
                  ]}
                  onPress={() => setSelectedSubcategoryId(sub.id)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedSubcategoryId === sub.id && styles.chipTextActive,
                    ]}
                  >
                    {sub.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Disponibilité</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  isAvailable && styles.toggleBtnActive,
                ]}
                onPress={() => setIsAvailable(true)}
              >
                <Text
                  style={[
                    styles.toggleBtnText,
                    isAvailable && styles.toggleBtnTextActive,
                  ]}
                >
                  Disponible
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  !isAvailable && styles.toggleBtnActive,
                ]}
                onPress={() => setIsAvailable(false)}
              >
                <Text
                  style={[
                    styles.toggleBtnText,
                    !isAvailable && styles.toggleBtnTextActive,
                  ]}
                >
                  Indisponible
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Tarif de base (FCFA)</Text>
            <TextInput
              style={styles.input}
              value={basePrice}
              onChangeText={setBasePrice}
              placeholder="Ex: 5000"
              placeholderTextColor="#B2A39A"
              keyboardType="numeric"
            />

            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={bio}
              onChangeText={setBio}
              placeholder="Présente ton activité, ton expérience, tes spécialités..."
              placeholderTextColor="#B2A39A"
              multiline
              textAlignVertical="top"
            />
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, saving && { opacity: 0.7 }]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>
              {saving ? "Enregistrement..." : "Enregistrer les modifications"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F6F1EA",
  },
  loaderWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loaderText: {
    marginTop: 12,
    color: "#7B6F6A",
    fontWeight: "600",
  },
  container: {
    padding: 18,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "white",
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  backArrow: {
    fontSize: 18,
    color: "#1C1412",
    fontWeight: "800",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1C1412",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 18,
  },
  label: {
    fontSize: 13,
    fontWeight: "800",
    color: "#1C1412",
    marginBottom: 8,
    marginTop: 8,
  },
  input: {
    backgroundColor: "#FFFDFC",
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: "#1C1412",
    fontSize: 15,
  },
  textarea: {
    minHeight: 110,
  },
  rowScroll: {
    marginBottom: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#FFFDFC",
    borderWidth: 1.4,
    borderColor: "#E7D8CF",
    marginRight: 10,
  },
  chipActive: {
    backgroundColor: "#E85D1F",
    borderColor: "#E85D1F",
  },
  chipText: {
    color: "#6F625C",
    fontWeight: "700",
    fontSize: 13,
  },
  chipTextActive: {
    color: "white",
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 8,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 24,
    marginBottom: 12,
  },
  avatarPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 24,
    backgroundColor: "#FFF1E9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarPlaceholderText: {
    fontSize: 40,
  },
  uploadBtn: {
    backgroundColor: "#1C1412",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  uploadBtnText: {
    color: "white",
    fontWeight: "800",
  },
  toggleRow: {
    flexDirection: "row",
    gap: 10,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.4,
    borderColor: "#E7D8CF",
    alignItems: "center",
    backgroundColor: "#FFFDFC",
  },
  toggleBtnActive: {
    backgroundColor: "#E85D1F",
    borderColor: "#E85D1F",
  },
  toggleBtnText: {
    color: "#6F625C",
    fontWeight: "800",
  },
  toggleBtnTextActive: {
    color: "white",
  },
  saveBtn: {
    backgroundColor: "#E85D1F",
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
  },
  saveBtnText: {
    color: "white",
    fontWeight: "900",
    fontSize: 15,
  },
});