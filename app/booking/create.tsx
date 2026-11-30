import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../src/lib/supabase";

type ArtisanMini = {
  id: string;
  full_name: string | null;
  city: string | null;
  quartier: string | null;
  base_price?: number | null;
  avatar_url?: string | null;
};

type ClientMini = {
  id: string;
  full_name: string | null;
  city: string | null;
  quartier: string | null;
};

export default function CreateBookingPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ artisanId?: string }>();
  const artisanId = typeof params.artisanId === "string" ? params.artisanId : "";

  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const submittingRef = useRef(false);

  const [artisan, setArtisan] = useState<ArtisanMini | null>(null);
  const [client, setClient] = useState<ClientMini | null>(null);

  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [isExpress, setIsExpress] = useState(false);

  const loadData = async () => {
    try {
      if (!artisanId) {
        Alert.alert("Erreur", "Artisan introuvable.");
        router.back();
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Erreur", "Tu dois être connecté.");
        router.replace("/auth/login?type=client");
        return;
      }

      const { data: artisanData, error: artisanError } = await supabase
        .from("artisans")
        .select("id, full_name, city, quartier, base_price, avatar_url")
        .eq("id", artisanId)
        .maybeSingle();

      if (artisanError) throw artisanError;

      const { data: clientData, error: clientError } = await supabase
        .from("profiles")
        .select("id, full_name, city, quartier")
        .eq("id", user.id)
        .maybeSingle();

      if (clientError) throw clientError;

      setArtisan(artisanData || null);
      setClient(clientData || null);

      if (clientData) {
        const autoAddress = [clientData.quartier, clientData.city]
          .filter(Boolean)
          .join(", ");
        setAddress(autoAddress);
      }
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Impossible de charger la page.");
    } finally {
      setPageLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [artisanId]);

  const handleSubmit = async () => {
    if (!artisanId) {
      Alert.alert("Erreur", "Artisan introuvable.");
      return;
    }

    if (!description.trim()) {
      Alert.alert("Erreur", "Décris ton besoin.");
      return;
    }

    if (!address.trim()) {
      Alert.alert("Erreur", "Ajoute l’adresse de l’intervention.");
      return;
    }

    // Prévention de la double soumission (ref + état UI)
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) throw new Error("Utilisateur non connecté.");

      const payload: Record<string, any> = {
        client_id: user.id,
        artisan_id: artisanId,
        description: description.trim(),
        address: address.trim(),
        is_express: isExpress,
        status: "pending",
      };

      if (scheduledAt.trim()) {
        payload.scheduled_at = scheduledAt.trim();
      }

      const { error } = await supabase.from("bookings").insert([payload]);

      if (error) throw error;

      Alert.alert("Succès", "Ta demande a bien été envoyée à l’artisan.");
      router.back();
    } catch (err: any) {
      Alert.alert("Erreur", err?.message || "Impossible d’envoyer la demande.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  if (pageLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.loadingText}>Chargement...</Text>
        </View>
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
            <Text style={styles.headerTitle}>Demande de mission</Text>
          </View>

          <View style={styles.heroCard}>
            <Text style={styles.heroLabel}>Artisan sélectionné</Text>
            <Text style={styles.heroName}>{artisan?.full_name || "Artisan"}</Text>
            <Text style={styles.heroMeta}>
              📍 {artisan?.quartier || "-"}, {artisan?.city || "-"}
            </Text>
            <Text style={styles.heroPrice}>
              💰 Tarif de base :{" "}
              {artisan?.base_price ? `${artisan.base_price} FCFA` : "Non défini"}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Ton besoin</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={description}
              onChangeText={setDescription}
              placeholder="Ex: fuite d’eau dans la cuisine, installation prise, réparation climatiseur..."
              placeholderTextColor="#B2A39A"
              multiline
              textAlignVertical="top"
            />

            <Text style={styles.label}>Adresse de l’intervention</Text>
            <TextInput
              style={styles.input}
              value={address}
              onChangeText={setAddress}
              placeholder="Ex: Cocody Angré 8e tranche, près du carrefour..."
              placeholderTextColor="#B2A39A"
            />

            <Text style={styles.label}>Date/heure souhaitée</Text>
            <TextInput
              style={styles.input}
              value={scheduledAt}
              onChangeText={setScheduledAt}
              placeholder="Ex: 2026-04-12 15:00"
              placeholderTextColor="#B2A39A"
            />

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Intervention express</Text>
                <Text style={styles.switchSub}>
                  Active cette option si c’est urgent
                </Text>
              </View>
              <Switch value={isExpress} onValueChange={setIsExpress} />
            </View>
          </View>

          <View style={styles.clientCard}>
            <Text style={styles.clientTitle}>Demande envoyée par</Text>
            <Text style={styles.clientName}>{client?.full_name || "Client"}</Text>
            <Text style={styles.clientMeta}>
              📍 {client?.quartier || "-"}, {client?.city || "-"}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            <Text style={styles.submitBtnText}>
              {loading ? "Envoi..." : "Envoyer la demande"}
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
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: "#7B6F6A",
    fontWeight: "700",
    fontSize: 16,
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
  heroCard: {
    backgroundColor: "#1C0A00",
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
  },
  heroLabel: {
    color: "#F5C8B2",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
  },
  heroName: {
    color: "white",
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 6,
  },
  heroMeta: {
    color: "#E8D7CF",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 6,
  },
  heroPrice: {
    color: "#FFD8C2",
    fontSize: 14,
    fontWeight: "800",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 16,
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
    minHeight: 120,
  },
  switchRow: {
    marginTop: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  switchTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: "#1C1412",
  },
  switchSub: {
    fontSize: 12,
    color: "#8F837D",
    marginTop: 4,
  },
  clientCard: {
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#E7D8CF",
    padding: 18,
    marginBottom: 18,
  },
  clientTitle: {
    fontSize: 12,
    color: "#8F837D",
    fontWeight: "700",
    marginBottom: 6,
  },
  clientName: {
    fontSize: 18,
    color: "#1C1412",
    fontWeight: "900",
    marginBottom: 4,
  },
  clientMeta: {
    fontSize: 13,
    color: "#6F625C",
    fontWeight: "700",
  },
  submitBtn: {
    backgroundColor: "#E85D1F",
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitBtnText: {
    color: "white",
    fontWeight: "900",
    fontSize: 15,
  },
});