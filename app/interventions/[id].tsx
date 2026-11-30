// LOT 9-10 — Timeline d'intervention + confirmations
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import {
  getInterventionByBooking,
  updateInterventionStatus,
  requestConfirmationCode,
  verifyConfirmationCode,
} from "../../src/lib/interventions";
import type { Intervention } from "../../src/types/booking";

type TimelineEvent = {
  key: string;
  label: string;
  timestamp?: string | null;
  done: boolean;
};

function buildTimeline(intervention: Intervention): TimelineEvent[] {
  return [
    { key: "scheduled",          label: "Rendez-vous confirmé",    timestamp: intervention.scheduled_at,    done: !!intervention.scheduled_at },
    { key: "on_the_way",         label: "Artisan en déplacement",  timestamp: intervention.artisan_departed_at, done: !!intervention.artisan_departed_at },
    { key: "arrived",            label: "Artisan arrivé",          timestamp: intervention.artisan_arrived_at,  done: !!intervention.artisan_arrived_at },
    { key: "in_progress",        label: "Intervention commencée",  timestamp: intervention.work_started_at,  done: !!intervention.work_started_at },
    { key: "completion_pending", label: "Travaux terminés",        timestamp: intervention.work_ended_at,    done: !!intervention.work_ended_at },
    { key: "completed",          label: "Confirmation client",     timestamp: intervention.client_confirmed_at, done: !!intervention.client_confirmed_at },
    { key: "closed",             label: "Clôturé",                 timestamp: intervention.closed_at,        done: !!intervention.closed_at },
  ];
}

function formatDate(val?: string | null) {
  if (!val) return null;
  return new Date(val).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

const STATUS_ACTIONS: Record<string, { artisan?: string; client?: string }> = {
  scheduled:          { artisan: "Je suis en route" },
  on_the_way:         { artisan: "Je suis arrivé" },
  arrived:            { artisan: "Démarrer l'intervention" },
  in_progress:        { artisan: "Terminer l'intervention" },
  completion_pending: { client: "Confirmer la fin" },
};

export default function InterventionDetailPage() {
  const router = useRouter();
  const auth = useAuth();
  const { id: bookingId } = useLocalSearchParams<{ id: string }>();
  const [intervention, setIntervention] = useState<Intervention | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [userRole, setUserRole] = useState<"client" | "artisan" | null>(null);
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [pendingCodeType, setPendingCodeType] = useState<"start" | "end" | null>(null);
  const [codeInput, setCodeInput] = useState("");

  useEffect(() => { if (bookingId) load(); }, [bookingId]);

  const load = async () => {
    setLoading(true);
    const { intervention: i } = await getInterventionByBooking(bookingId!);
    setIntervention(i);

    if (auth.user && i) {
      if (i.client_id === auth.user.id) setUserRole("client");
      else {
        const { supabase } = await import("../../src/lib/supabase");
        const { data } = await supabase.from("artisans").select("id").eq("user_id", auth.user.id).maybeSingle();
        if (data?.id === i.artisan_id) setUserRole("artisan");
      }
    }
    setLoading(false);
  };

  const handleAction = async (newStatus: Intervention["status"]) => {
    if (!intervention) return;
    setUpdating(true);
    const { error } = await updateInterventionStatus(intervention.id, newStatus);
    if (error) Alert.alert("Erreur", error);
    else await load();
    setUpdating(false);
  };

  const handleRequestCode = async (codeType: "start" | "end") => {
    if (!intervention) return;
    setUpdating(true);
    const { code, error } = await requestConfirmationCode(intervention.id, codeType);
    setUpdating(false);
    if (error) { Alert.alert("Erreur", error); return; }
    Alert.alert(
      "Code généré",
      `Communiquez ce code au ${codeType === "start" ? "client pour démarrer" : "client pour confirmer la fin"} :\n\n${code}`,
      [{ text: "OK" }]
    );
  };

  const handleVerifyCode = async () => {
    if (!intervention || !pendingCodeType || !codeInput.trim()) return;
    setUpdating(true);
    const { success, reason, error } = await verifyConfirmationCode(
      intervention.id, pendingCodeType, codeInput.trim(), userRole!
    );
    setUpdating(false);
    if (error) { Alert.alert("Erreur", error); return; }
    if (!success) {
      const reasons: Record<string, string> = {
        wrong_code:          "Code incorrect.",
        code_expired:        "Code expiré. Demandez un nouveau code.",
        max_attempts_reached:"Trop de tentatives. Contactez le support.",
        no_code_generated:   "Aucun code généré.",
      };
      Alert.alert("Échec", reasons[reason ?? ""] ?? "Code invalide.");
    } else {
      Alert.alert("Confirmé !", "Confirmation enregistrée.");
      setShowCodeInput(false);
      setCodeInput("");
      setPendingCodeType(null);
      await load();
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}><ActivityIndicator size="large" color="#E85D1F" /></View>
      </SafeAreaView>
    );
  }

  if (!intervention) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <Text style={s.emptyText}>Aucune intervention associée.</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={s.link}>← Retour</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const timeline = buildTimeline(intervention);
  const actions = STATUS_ACTIONS[intervention.status] ?? {};
  const myAction = userRole === "artisan" ? actions.artisan : actions.client;

  const statusMap: Record<string, Intervention["status"]> = {
    "Je suis en route":           "on_the_way",
    "Je suis arrivé":             "arrived",
    "Démarrer l'intervention":    "in_progress",
    "Terminer l'intervention":    "completion_pending",
    "Confirmer la fin":           "completed",
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.header}>
          <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
            <Text style={s.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>Intervention</Text>
        </View>

        {/* Statut courant */}
        <View style={s.statusCard}>
          <Text style={s.statusText}>{intervention.status}</Text>
          <View style={s.confirmRow}>
            <Text style={s.confirmLabel}>
              Début — Artisan : {intervention.start_confirmed_by_artisan ? "✅" : "⬜"}  Client : {intervention.start_confirmed_by_client ? "✅" : "⬜"}
            </Text>
          </View>
          <View style={s.confirmRow}>
            <Text style={s.confirmLabel}>
              Fin — Artisan : {intervention.end_confirmed_by_artisan ? "✅" : "⬜"}  Client : {intervention.end_confirmed_by_client ? "✅" : "⬜"}
            </Text>
          </View>
        </View>

        {/* Timeline */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Suivi de l'intervention</Text>
          {timeline.map((event, idx) => (
            <View key={event.key} style={s.timelineItem}>
              <View style={s.dotColumn}>
                <View style={[s.dot, event.done && s.dotDone]} />
                {idx < timeline.length - 1 && <View style={[s.line, event.done && s.lineDone]} />}
              </View>
              <View style={s.timelineContent}>
                <Text style={[s.eventLabel, event.done && s.eventLabelDone]}>{event.label}</Text>
                {event.timestamp && (
                  <Text style={s.eventTime}>{formatDate(event.timestamp)}</Text>
                )}
              </View>
            </View>
          ))}
        </View>

        {/* Action principale */}
        {myAction && !updating && (
          <TouchableOpacity
            style={s.primaryAction}
            onPress={() => {
              const target = statusMap[myAction];
              if (target) handleAction(target);
            }}
          >
            <Text style={s.primaryActionText}>{myAction}</Text>
          </TouchableOpacity>
        )}

        {/* Codes de confirmation */}
        {userRole === "artisan" && intervention.status === "arrived" && !intervention.start_confirmed_by_artisan && (
          <TouchableOpacity style={s.codeBtn} onPress={() => handleRequestCode("start")}>
            <Text style={s.codeBtnText}>Générer code de début</Text>
          </TouchableOpacity>
        )}

        {userRole === "artisan" && intervention.status === "in_progress" && !intervention.end_confirmed_by_artisan && (
          <TouchableOpacity style={s.codeBtn} onPress={() => handleRequestCode("end")}>
            <Text style={s.codeBtnText}>Générer code de fin</Text>
          </TouchableOpacity>
        )}

        {userRole === "client" && ["arrived", "in_progress"].includes(intervention.status) && (
          <TouchableOpacity
            style={s.codeBtn}
            onPress={() => {
              setPendingCodeType(intervention.status === "arrived" ? "start" : "end");
              setShowCodeInput(true);
            }}
          >
            <Text style={s.codeBtnText}>Saisir le code de confirmation</Text>
          </TouchableOpacity>
        )}

        {showCodeInput && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Code de confirmation</Text>
            <TextInput
              style={s.codeInput}
              value={codeInput}
              onChangeText={setCodeInput}
              placeholder="000000"
              keyboardType="number-pad"
              maxLength={6}
            />
            <TouchableOpacity style={s.primaryAction} onPress={handleVerifyCode} disabled={updating}>
              <Text style={s.primaryActionText}>{updating ? "Vérification..." : "Valider le code"}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowCodeInput(false)}>
              <Text style={[s.link, { textAlign: "center", marginTop: 8 }]}>Annuler</Text>
            </TouchableOpacity>
          </View>
        )}

        {updating && <ActivityIndicator color="#E85D1F" style={{ marginVertical: 16 }} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: 18, paddingBottom: 48 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  backBtn: { width: 42, height: 42, borderRadius: 14, backgroundColor: "white", borderWidth: 1.5, borderColor: "#E7D8CF", alignItems: "center", justifyContent: "center", marginRight: 12 },
  backArrow: { fontSize: 18, color: "#1C1412", fontWeight: "800" },
  headerTitle: { fontSize: 22, fontWeight: "900", color: "#1C1412" },
  statusCard: { backgroundColor: "#1C0A00", borderRadius: 20, padding: 16, marginBottom: 14 },
  statusText: { color: "#F5C8B2", fontSize: 16, fontWeight: "900", textTransform: "uppercase", marginBottom: 10 },
  confirmRow: { marginBottom: 4 },
  confirmLabel: { color: "#E8D7CF", fontSize: 13, fontWeight: "600" },
  card: { backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 18, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: "900", color: "#1C1412", marginBottom: 16 },
  timelineItem: { flexDirection: "row", alignItems: "flex-start", marginBottom: 0 },
  dotColumn: { alignItems: "center", width: 20, marginRight: 12 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#E7D8CF", marginTop: 2 },
  dotDone: { backgroundColor: "#E85D1F" },
  line: { width: 2, flex: 1, minHeight: 28, backgroundColor: "#E7D8CF", marginVertical: 2 },
  lineDone: { backgroundColor: "#E85D1F" },
  timelineContent: { flex: 1, paddingBottom: 12 },
  eventLabel: { fontSize: 13, fontWeight: "700", color: "#8F837D" },
  eventLabelDone: { color: "#1C1412" },
  eventTime: { fontSize: 11, color: "#8F837D", marginTop: 2 },
  primaryAction: { backgroundColor: "#E85D1F", borderRadius: 16, paddingVertical: 16, alignItems: "center", marginBottom: 12 },
  primaryActionText: { color: "white", fontWeight: "900", fontSize: 15 },
  codeBtn: { backgroundColor: "white", borderRadius: 16, borderWidth: 1.5, borderColor: "#E85D1F", paddingVertical: 14, alignItems: "center", marginBottom: 12 },
  codeBtnText: { color: "#E85D1F", fontWeight: "800", fontSize: 14 },
  codeInput: { backgroundColor: "#F6F1EA", borderRadius: 14, borderWidth: 1.5, borderColor: "#E7D8CF", paddingVertical: 14, paddingHorizontal: 20, fontSize: 24, fontWeight: "900", textAlign: "center", letterSpacing: 8, marginBottom: 12, color: "#1C1412" },
  emptyText: { color: "#8F837D", fontSize: 14, fontWeight: "600" },
  link: { color: "#E85D1F", fontWeight: "700" },
});
