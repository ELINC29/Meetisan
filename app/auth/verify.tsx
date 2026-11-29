import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../src/lib/supabase";

export default function Verify() {
  const router = useRouter();
  const [avatar, setAvatar] = useState<string | null>(null);
  const [idCard, setIdCard] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async (type: "avatar" | "idCard" | "selfie") => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission refusée", "On a besoin d'accéder à tes photos !");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: type === "avatar" ? [1, 1] : [4, 3],
      quality: 0.7,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      if (type === "avatar") setAvatar(uri);
      if (type === "idCard") setIdCard(uri);
      if (type === "selfie") setSelfie(uri);
    }
  };

  const takePhoto = async (type: "avatar" | "idCard" | "selfie") => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission refusée", "On a besoin d'accéder à ta caméra !");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: type === "avatar" ? [1, 1] : [4, 3],
      quality: 0.7,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      if (type === "avatar") setAvatar(uri);
      if (type === "idCard") setIdCard(uri);
      if (type === "selfie") setSelfie(uri);
    }
  };

  const showOptions = (type: "avatar" | "idCard" | "selfie") => {
    Alert.alert("Ajouter une photo", "Choisis une option", [
      { text: "📷 Prendre une photo", onPress: () => takePhoto(type) },
      { text: "🖼️ Depuis la galerie", onPress: () => pickImage(type) },
      { text: "Annuler", style: "cancel" },
    ]);
  };

  // Génère une URL signée (7 jours) au lieu d'une URL publique permanente.
  // PRÉREQUIS : le bucket "meetisan-docs" DOIT être configuré en "Private" dans
  // Supabase Dashboard > Storage > meetisan-docs > Policies.
  // Sans cette configuration, les documents restent accessibles sans authentification.
  const uploadImage = async (uri: string, path: string) => {
    const response = await fetch(uri);
    const blob = await response.blob();
    const arrayBuffer = await new Response(blob).arrayBuffer();

    const { error } = await supabase.storage
      .from("meetisan-docs")
      .upload(path, arrayBuffer, {
        contentType: "image/jpeg",
        upsert: true,
      });

    if (error) throw error;

    const { data: signedData, error: signError } = await supabase.storage
      .from("meetisan-docs")
      .createSignedUrl(path, 60 * 60 * 24 * 7); // 7 jours

    if (signError || !signedData?.signedUrl) {
      throw new Error("Impossible de générer l'URL sécurisée du document.");
    }

    return signedData.signedUrl;
  };

  const handleSubmit = async () => {
    if (!avatar || !idCard || !selfie) {
      Alert.alert("Incomplet", "Ajoute toutes les photos requises !");
      return;
    }

    setLoading(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Non connecté");

      const avatarUrl = await uploadImage(avatar, `${user.id}/avatar.jpg`);
      const idCardUrl = await uploadImage(idCard, `${user.id}/id_card.jpg`);
      const selfieUrl = await uploadImage(selfie, `${user.id}/selfie.jpg`);

      const { data: artisanRow, error: artisanFetchError } = await supabase
        .from("artisans")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (artisanFetchError) throw artisanFetchError;
      if (!artisanRow) throw new Error("Aucun profil artisan trouvé.");

      const { error: updateError } = await supabase
        .from("artisans")
        .update({
          avatar_url: avatarUrl,
          id_card_url: idCardUrl,
          selfie_url: selfieUrl,
          verification_status: "pending",
        })
        .eq("user_id", user.id);

      if (updateError) throw updateError;

      Alert.alert(
        "✅ Dossier envoyé !",
        "Ton dossier est en cours de vérification. Tu seras notifié sous 24h.",
        [{ text: "OK", onPress: () => router.replace("/(artisan)/dashboard") }]
      );
    } catch (error: any) {
      Alert.alert("Erreur", error?.message || "Problème lors de l'envoi. Réessaie !");
    } finally {
      setLoading(false);
    }
  };

  const UploadBox = ({
    type, label, sublabel, icon, value,
  }: {
    type: "avatar" | "idCard" | "selfie";
    label: string;
    sublabel: string;
    icon: string;
    value: string | null;
  }) => (
    <TouchableOpacity
      style={[styles.uploadBox, value && styles.uploadBoxDone]}
      onPress={() => showOptions(type)}
    >
      {value ? (
        <View style={styles.uploadPreview}>
          <Image source={{ uri: value }} style={styles.previewImg} />
          <View style={styles.previewOverlay}>
            <Text style={styles.previewCheck}>✅</Text>
            <Text style={styles.previewChange}>Changer</Text>
          </View>
        </View>
      ) : (
        <View style={styles.uploadContent}>
          <Text style={styles.uploadIcon}>{icon}</Text>
          <Text style={styles.uploadLabel}>{label}</Text>
          <Text style={styles.uploadSub}>{sublabel}</Text>
          <View style={styles.uploadBtn}>
            <Text style={styles.uploadBtnText}>+ Ajouter</Text>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.bgCircle1} />
      <View style={styles.bgCircle2} />

      <View style={styles.header}>
        <View style={styles.logoRow}>
          <View style={styles.logoBox}>
            <Text style={styles.logoEmoji}>👷</Text>
          </View>
          <Text style={styles.logoText}>
            MEE<Text style={styles.orange}>TISAN</Text>
          </Text>
        </View>
      </View>

      <View style={styles.titleBlock}>
        <Text style={styles.title}>Vérifie ton identité 🔒</Text>
        <Text style={styles.sub}>
          Pour la sécurité de nos clients, nous vérifions l'identité de tous nos artisans.
        </Text>
        <View style={styles.titleLine} />
      </View>

      <View style={styles.stepsRow}>
        {[
          { num: "1", label: "Photo", done: !!avatar },
          { num: "2", label: "Pièce d'identité", done: !!idCard },
          { num: "3", label: "Selfie", done: !!selfie },
        ].map((s, i) => (
          <View key={i} style={styles.step}>
            <View style={[styles.stepDot, s.done && styles.stepDotDone]}>
              <Text style={styles.stepNum}>{s.done ? "✓" : s.num}</Text>
            </View>
            <Text style={styles.stepLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.uploads}>
        <UploadBox
          type="avatar"
          label="Ta photo de profil"
          sublabel="Photo claire de ton visage"
          icon="🤳"
          value={avatar}
        />
        <UploadBox
          type="idCard"
          label="Pièce d'identité"
          sublabel="CNI, passeport ou permis de conduire"
          icon="📄"
          value={idCard}
        />
        <UploadBox
          type="selfie"
          label="Selfie avec ta pièce"
          sublabel="Tiens ta pièce à côté de ton visage"
          icon="🤳📄"
          value={selfie}
        />
      </View>

      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          🔐 Tes documents sont chiffrés et sécurisés. Ils ne seront utilisés que pour la vérification de ton identité.
        </Text>
      </View>

      <TouchableOpacity
        style={[
          styles.btnPrimary,
          (!avatar || !idCard || !selfie) && styles.btnDisabled,
          loading && styles.btnLoading,
        ]}
        onPress={handleSubmit}
        disabled={!avatar || !idCard || !selfie || loading}
      >
        {loading ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.btnText}>Envoyer mon dossier 🚀</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.skipBtn}
        onPress={() => router.replace("/(artisan)/dashboard")}
      >
        <Text style={styles.skipText}>Faire plus tard →</Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFF8F0" },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  bgCircle1: {
    position: "absolute", width: 250, height: 250, borderRadius: 125,
    backgroundColor: "#E8500A08", top: -60, right: -60,
  },
  bgCircle2: {
    position: "absolute", width: 180, height: 180, borderRadius: 90,
    backgroundColor: "#F59E0B06", bottom: 80, left: -50,
  },
  header: { paddingTop: 56, marginBottom: 20 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBox: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: "#E8500A",
    alignItems: "center", justifyContent: "center",
  },
  logoEmoji: { fontSize: 20 },
  logoText: { fontSize: 22, fontWeight: "900", color: "#1C1412" },
  orange: { color: "#E8500A" },
  titleBlock: { marginBottom: 24 },
  title: { fontSize: 26, fontWeight: "900", color: "#1C1412", marginBottom: 8 },
  sub: { fontSize: 13, color: "#9B8E88", lineHeight: 20 },
  titleLine: { width: 40, height: 3, borderRadius: 2, backgroundColor: "#1C0A00", marginTop: 10 },
  stepsRow: {
    flexDirection: "row", justifyContent: "space-between", backgroundColor: "white",
    borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1.5, borderColor: "#EBD9CF",
  },
  step: { alignItems: "center", gap: 6, flex: 1 },
  stepDot: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: "#F5EDE6",
    alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#EBD9CF",
  },
  stepDotDone: { backgroundColor: "#E8500A", borderColor: "#E8500A" },
  stepNum: { fontSize: 13, fontWeight: "800", color: "white" },
  stepLabel: { fontSize: 10, fontWeight: "700", color: "#9B8E88", textAlign: "center" },
  uploads: { gap: 12, marginBottom: 16 },
  uploadBox: {
    backgroundColor: "white", borderRadius: 18, borderWidth: 2,
    borderColor: "#EBD9CF", borderStyle: "dashed", overflow: "hidden", minHeight: 120,
  },
  uploadBoxDone: { borderStyle: "solid", borderColor: "#E8500A" },
  uploadContent: { minHeight: 120, alignItems: "center", justifyContent: "center", padding: 16 },
  uploadIcon: { fontSize: 28, marginBottom: 8 },
  uploadLabel: {
    fontSize: 15, fontWeight: "800", color: "#1C1412", marginBottom: 4, textAlign: "center",
  },
  uploadSub: {
    fontSize: 12, color: "#9B8E88", textAlign: "center", marginBottom: 10, lineHeight: 18,
  },
  uploadBtn: {
    backgroundColor: "#FFF3EC", borderWidth: 1.5, borderColor: "#E8500A30",
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
  },
  uploadBtnText: { color: "#E8500A", fontWeight: "800", fontSize: 13 },
  uploadPreview: { position: "relative", width: "100%", height: 160 },
  previewImg: { width: "100%", height: "100%", resizeMode: "cover" },
  previewOverlay: {
    position: "absolute", inset: 0, backgroundColor: "#00000055",
    justifyContent: "space-between", alignItems: "flex-end", padding: 12,
  },
  previewCheck: { fontSize: 22 },
  previewChange: {
    color: "white", fontWeight: "800", backgroundColor: "#00000066",
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, fontSize: 12,
  },
  infoBox: {
    backgroundColor: "#FFF3EC", borderColor: "#E8500A30",
    borderWidth: 1.5, borderRadius: 16, padding: 14, marginBottom: 18,
  },
  infoText: { color: "#7B6F6A", fontSize: 12, lineHeight: 18, fontWeight: "600" },
  btnPrimary: {
    backgroundColor: "#1C0A00", borderRadius: 18, padding: 18, alignItems: "center",
    shadowColor: "#1C0A00", shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35, shadowRadius: 20, marginBottom: 16,
  },
  btnDisabled: { opacity: 0.5 },
  btnLoading: { opacity: 0.7 },
  btnText: { color: "white", fontSize: 16, fontWeight: "800" },
  skipBtn: { alignItems: "center" },
  skipText: { color: "#E8500A", fontSize: 14, fontWeight: "800" },
});