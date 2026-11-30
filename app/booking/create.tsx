// LOT 3-4 — Création de demande client (Standard, Express, Devis)
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Alert, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Switch, Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { createBooking } from "../../src/lib/bookings";
import type { BookingType, UrgencyLevel } from "../../src/types/booking";

const URGENCY_OPTS: { value: UrgencyLevel; label: string }[] = [
  { value: "normal",     label: "Normal" },
  { value: "urgent",     label: "Urgent" },
  { value: "very_urgent",label: "Très urgent" },
];

const TIMESLOT_OPTS = [
  "Matin (8h-12h)", "Après-midi (12h-17h)", "Soirée (17h-20h)", "Flexible",
];

export default function CreateBookingPage() {
  const router = useRouter();
  const auth = useAuth();
  const params = useLocalSearchParams<{ artisanId?: string; mode?: string; clientId?: string }>();
  const artisanId = typeof params.artisanId === "string" ? params.artisanId : "";
  const mode = (params.mode as BookingType) ?? "standard";

  const [pageLoading, setPageLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);

  // Artisan info
  const [artisanName, setArtisanName] = useState("");
  const [artisanCity, setArtisanCity] = useState("");

  // Formulaire
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [commune, setCommune] = useState("");
  const [quartier, setQuartier] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredSlot, setPreferredSlot] = useState(TIMESLOT_OPTS[3]);
  const [urgency, setUrgency] = useState<UrgencyLevel>("normal");
  const [budgetFcfa, setBudgetFcfa] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [isExpress, setIsExpress] = useState(mode === "express");

  useEffect(() => {
    loadArtisan();
  }, [artisanId]);

  const loadArtisan = async () => {
    if (!artisanId) {
      Alert.alert("Erreur", "Artisan introuvable.");
      router.back();
      return;
    }
    const { supabase } = await import("../../src/lib/supabase");
    const { data } = await supabase
      .from("artisans")
      .select("full_name, city, quartier")
      .eq("id", artisanId)
      .maybeSingle();

    setArtisanName(data?.full_name ?? "Artisan");
    setArtisanCity([data?.quartier, data?.city].filter(Boolean).join(", "));

    // Préremplir adresse depuis le profil client
    if (auth.user) {
      const { supabase: sb } = await import("../../src/lib/supabase");
      const { data: profile } = await sb
        .from("profiles")
        .select("city, quartier")
        .eq("id", auth.user.id)
        .maybeSingle();
      if (profile) {
        setCommune(profile.city ?? "");
        setQuartier(profile.quartier ?? "");
        setAddress([profile.quartier, profile.city].filter(Boolean).join(", "));
      }
    }
    setPageLoading(false);
  };

  const validate = (): string | null => {
    if (!description.trim()) return "Décris ton besoin.";
    if (description.trim().length < 10) return "Décris ton besoin plus précisément (10 caractères min.).";
    if (!address.trim()) return "Ajoute l'adresse de l'intervention.";
    if (budgetFcfa && (isNaN(Number(budgetFcfa)) || Number(budgetFcfa) < 0)) return "Budget invalide.";
    return null;
  };

  const handleSubmit = async () => {
    const validationError = validate();
    if (validationError) { Alert.alert("Formulaire incomplet", validationError); return; }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);

    try {
      const { booking, error } = await createBooking({
        artisan_id: artisanId,
        booking_type: mode,
        description: description.trim(),
        address: address.trim(),
        commune: commune.trim() || undefined,
        quartier_intervention: quartier.trim() || undefined,
        preferred_date: preferredDate.trim() || undefined,
        preferred_time_slot: preferredSlot,
        urgency_level: urgency,
        budget_fcfa: budgetFcfa ? parseInt(budgetFcfa, 10) : undefined,
        additional_notes: additionalNotes.trim() || undefined,
        is_express: isExpress || mode === "express",
      });

      if (error) throw new Error(error);
      if (!booking) throw new Error("Réservation introuvable.");

      const modeLabel = mode === "devis" ? "Demande de devis" : "Demande";
      Alert.alert("Envoyée !", `${modeLabel} transmise à ${artisanName}.`, [
        { text: "OK", onPress: () => router.replace("/(tabs)/requests") },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Impossible d'envoyer la demande.";
      Alert.alert("Erreur", msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  if (!auth.user || pageLoading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <Text style={s.loadingText}>Chargement...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const modeTitle = mode === "devis" ? "Demande de devis" : mode === "express" ? "Intervention express" : "Demande de mission";

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={s.container}>
          <View style={s.header}>
            <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
              <Text style={s.backArrow}>←</Text>
            </TouchableOpacity>
            <Text style={s.headerTitle}>{modeTitle}</Text>
          </View>

          {/* Artisan sélectionné */}
          <View style={s.heroCard}>
            <Text style={s.heroLabel}>Artisan sélectionné</Text>
            <Text style={s.heroName}>{artisanName}</Text>
            {artisanCity ? <Text style={s.heroMeta}>📍 {artisanCity}</Text> : null}
            {mode === "express" && (
              <View style={s.expressChip}><Text style={s.expressChipText}>⚡ Express</Text></View>
            )}
            {mode === "devis" && (
              <View style={[s.expressChip, { backgroundColor: "#1e3a5f" }]}>
                <Text style={s.expressChipText}>📋 Devis</Text>
              </View>
            )}
          </View>

          {/* Description du besoin */}
          <View style={s.card}>
            <Text style={s.sectionTitle}>Ton besoin</Text>

            <Text style={s.label}>Description *</Text>
            <TextInput
              style={[s.input, s.textarea]}
              value={description}
              onChangeText={setDescription}
              placeholder={mode === "devis"
                ? "Décris le projet en détail : surface, matériaux souhaités, contraintes..."
                : "Ex: fuite d'eau sous l'évier, court-circuit dans la chambre..."}
              placeholderTextColor="#B2A39A"
              multiline
              textAlignVertical="top"
              maxLength={1000}
            />
            <Text style={s.charCount}>{description.length}/1000</Text>

            <Text style={s.label}>Urgence</Text>
            <View style={s.pillRow}>
              {URGENCY_OPTS.map(opt => (
                <TouchableOpacity
                  key={opt.value}
                  style={[s.pill, urgency === opt.value && s.pillActive]}
                  onPress={() => setUrgency(opt.value)}
                >
                  <Text style={[s.pillText, urgency === opt.value && s.pillTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {mode !== "express" && (
              <>
                <Text style={s.label}>Budget indicatif (FCFA)</Text>
                <TextInput
                  style={s.input}
                  value={budgetFcfa}
                  onChangeText={setBudgetFcfa}
                  placeholder="Ex: 15000 (facultatif)"
                  placeholderTextColor="#B2A39A"
                  keyboardType="numeric"
                />
              </>
            )}

            <Text style={s.label}>Notes complémentaires</Text>
            <TextInput
              style={[s.input, { minHeight: 70 }]}
              value={additionalNotes}
              onChangeText={setAdditionalNotes}
              placeholder="Accès, codes, disponibilités..."
              placeholderTextColor="#B2A39A"
              multiline
            />
          </View>

          {/* Adresse */}
          <View style={s.card}>
            <Text style={s.sectionTitle}>Adresse d'intervention</Text>

            <Text style={s.label}>Adresse *</Text>
            <TextInput
              style={s.input}
              value={address}
              onChangeText={setAddress}
              placeholder="Ex: Rue 23, Angré 8e tranche..."
              placeholderTextColor="#B2A39A"
            />

            <View style={s.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={s.label}>Commune</Text>
                <TextInput
                  style={s.input}
                  value={commune}
                  onChangeText={setCommune}
                  placeholder="Cocody, Yopougon..."
                  placeholderTextColor="#B2A39A"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Quartier</Text>
                <TextInput
                  style={s.input}
                  value={quartier}
                  onChangeText={setQuartier}
                  placeholder="Angré, Sicogi..."
                  placeholderTextColor="#B2A39A"
                />
              </View>
            </View>
          </View>

          {/* Planification */}
          {mode !== "express" && (
            <View style={s.card}>
              <Text style={s.sectionTitle}>Planification</Text>

              <Text style={s.label}>Date souhaitée</Text>
              <TextInput
                style={s.input}
                value={preferredDate}
                onChangeText={setPreferredDate}
                placeholder="Ex: 2026-12-15 (AAAA-MM-JJ)"
                placeholderTextColor="#B2A39A"
              />

              <Text style={s.label}>Créneau horaire</Text>
              <View style={s.pillRow}>
                {TIMESLOT_OPTS.map(slot => (
                  <TouchableOpacity
                    key={slot}
                    style={[s.pill, preferredSlot === slot && s.pillActive]}
                    onPress={() => setPreferredSlot(slot)}
                  >
                    <Text style={[s.pillText, preferredSlot === slot && s.pillTextActive]}>
                      {slot}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Express toggle pour mode standard */}
          {mode === "standard" && (
            <View style={s.card}>
              <View style={s.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.switchTitle}>Intervention express</Text>
                  <Text style={s.switchSub}>Active si c'est urgent</Text>
                </View>
                <Switch value={isExpress} onValueChange={setIsExpress} trackColor={{ true: "#E85D1F" }} />
              </View>
            </View>
          )}

          <TouchableOpacity
            style={[s.submitBtn, loading && { opacity: 0.65 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            <Text style={s.submitBtnText}>
              {loading ? "Envoi en cours..." : mode === "devis" ? "Envoyer la demande de devis" : "Envoyer la demande"}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { color: "#7B6F6A", fontWeight: "700", fontSize: 16 },
  container: { padding: 18, paddingBottom: 48 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  backBtn: { width: 42, height: 42, borderRadius: 14, backgroundColor: "white", borderWidth: 1.5, borderColor: "#E7D8CF", alignItems: "center", justifyContent: "center", marginRight: 12 },
  backArrow: { fontSize: 18, color: "#1C1412", fontWeight: "800" },
  headerTitle: { fontSize: 22, fontWeight: "900", color: "#1C1412", flex: 1 },
  heroCard: { backgroundColor: "#1C0A00", borderRadius: 24, padding: 20, marginBottom: 16 },
  heroLabel: { color: "#F5C8B2", fontSize: 12, fontWeight: "700", marginBottom: 6 },
  heroName: { color: "white", fontSize: 22, fontWeight: "900", marginBottom: 4 },
  heroMeta: { color: "#E8D7CF", fontSize: 13, fontWeight: "600" },
  expressChip: { marginTop: 10, alignSelf: "flex-start", backgroundColor: "#E85D1F", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  expressChipText: { color: "white", fontSize: 12, fontWeight: "800" },
  card: { backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 18, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: "900", color: "#1C1412", marginBottom: 14 },
  label: { fontSize: 13, fontWeight: "800", color: "#1C1412", marginBottom: 8, marginTop: 10 },
  input: { backgroundColor: "#FFFDFC", borderWidth: 1.5, borderColor: "#E7D8CF", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, color: "#1C1412", fontSize: 15 },
  textarea: { minHeight: 110 },
  charCount: { fontSize: 11, color: "#B2A39A", textAlign: "right", marginTop: 4 },
  row: { flexDirection: "row" },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 4 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: "#F3EDE8", borderWidth: 1.5, borderColor: "#E7D8CF" },
  pillActive: { backgroundColor: "#E85D1F", borderColor: "#E85D1F" },
  pillText: { fontSize: 13, fontWeight: "700", color: "#6F625C" },
  pillTextActive: { color: "white" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  switchTitle: { fontSize: 15, fontWeight: "900", color: "#1C1412" },
  switchSub: { fontSize: 12, color: "#8F837D", marginTop: 2 },
  submitBtn: { backgroundColor: "#E85D1F", borderRadius: 16, paddingVertical: 18, alignItems: "center", marginTop: 8 },
  submitBtnText: { color: "white", fontWeight: "900", fontSize: 16 },
});
