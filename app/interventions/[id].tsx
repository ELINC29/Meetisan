// LOT 9-10-11 — Timeline d'intervention + confirmations + Design System M013
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert, ScrollView, StyleSheet,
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
import { Colors, Radius, Spacing, Typography } from "../../src/design/tokens";
import { Button, EmptyState, Timeline } from "../../src/components/ui";
import type { TimelineEvent as UITimelineEvent } from "../../src/components/ui";

function buildTimeline(intervention: Intervention): UITimelineEvent[] {
  const makeEvent = (
    id: string, label: string, timestamp?: string | null, isCurrent?: boolean
  ): UITimelineEvent => ({
    id,
    label,
    date: timestamp ? formatDate(timestamp) ?? undefined : undefined,
    status: timestamp ? 'completed' : isCurrent ? 'active' : 'pending',
    icon: timestamp ? '✓' : undefined,
  });

  const s = intervention.status;
  return [
    makeEvent("scheduled",          "Rendez-vous confirmé",   intervention.scheduled_at,       s === "scheduled"),
    makeEvent("on_the_way",         "Artisan en déplacement", intervention.artisan_departed_at, s === "on_the_way"),
    makeEvent("arrived",            "Artisan arrivé",         intervention.artisan_arrived_at,  s === "arrived"),
    makeEvent("in_progress",        "Intervention commencée", intervention.work_started_at,     s === "in_progress"),
    makeEvent("completion_pending", "Travaux terminés",       intervention.work_ended_at,       s === "completion_pending"),
    makeEvent("completed",          "Confirmation client",    intervention.client_confirmed_at,  s === "completed"),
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
        <View style={s.center}>
          <EmptyState icon="⏳" title="Chargement..." variant="compact" />
        </View>
      </SafeAreaView>
    );
  }

  if (!intervention) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <EmptyState
            icon="📭"
            title="Aucune intervention associée"
            action={{ label: "← Retour", onPress: () => router.back() }}
          />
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

        {/* Timeline — composant design system M013 */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Suivi de l'intervention</Text>
          <Timeline events={timeline} />
        </View>

        {/* Action principale */}
        {myAction && (
          <Button
            label={myAction}
            variant="primary"
            size="lg"
            loading={updating}
            onPress={() => {
              const target = statusMap[myAction];
              if (target) handleAction(target);
            }}
            style={{ marginBottom: Spacing[3] }}
          />
        )}

        {/* Codes de confirmation */}
        {userRole === "artisan" && intervention.status === "arrived" && !intervention.start_confirmed_by_artisan && (
          <Button variant="secondary" label="Générer code de début" onPress={() => handleRequestCode("start")} loading={updating} style={{ marginBottom: Spacing[3] }} />
        )}

        {userRole === "artisan" && intervention.status === "in_progress" && !intervention.end_confirmed_by_artisan && (
          <Button variant="secondary" label="Générer code de fin" onPress={() => handleRequestCode("end")} loading={updating} style={{ marginBottom: Spacing[3] }} />
        )}

        {userRole === "client" && ["arrived", "in_progress"].includes(intervention.status) && (
          <Button
            variant="secondary"
            label="Saisir le code de confirmation"
            onPress={() => {
              setPendingCodeType(intervention.status === "arrived" ? "start" : "end");
              setShowCodeInput(true);
            }}
            style={{ marginBottom: Spacing[3] }}
          />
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
            <Button label={updating ? "Vérification..." : "Valider le code"} onPress={handleVerifyCode} loading={updating} style={{ marginBottom: Spacing[2] }} />
            <TouchableOpacity onPress={() => setShowCodeInput(false)}>
              <Text style={[s.link, { textAlign: "center", marginTop: Spacing[2] }]}>Annuler</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: Spacing[4], paddingBottom: Spacing[12] },
  header: { flexDirection: "row", alignItems: "center", marginBottom: Spacing[4] },
  backBtn: { width: 42, height: 42, borderRadius: Radius.md, backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border, alignItems: "center", justifyContent: "center", marginRight: Spacing[3] },
  backArrow: { fontSize: 18, color: Colors.textPrimary, fontWeight: Typography.weight.extrabold },
  headerTitle: { fontSize: Typography.size['2xl'], fontWeight: Typography.weight.black, color: Colors.textPrimary },
  statusCard: { backgroundColor: Colors.artisan, borderRadius: Radius.xl, padding: Spacing[4], marginBottom: Spacing[3] },
  statusText: { color: '#F5C8B2', fontSize: Typography.size.xl, fontWeight: Typography.weight.black, textTransform: "uppercase", marginBottom: Spacing[2] },
  confirmRow: { marginBottom: Spacing[1] },
  confirmLabel: { color: '#E8D7CF', fontSize: Typography.size.base, fontWeight: Typography.weight.semibold },
  card: { backgroundColor: Colors.surface, borderRadius: Radius['2xl'], borderWidth: 1.5, borderColor: Colors.border, padding: Spacing[4], marginBottom: Spacing[3] },
  cardTitle: { fontSize: Typography.size.xl, fontWeight: Typography.weight.black, color: Colors.textPrimary, marginBottom: Spacing[4] },
  codeBtn: { backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.primary, paddingVertical: Spacing[3], alignItems: "center", marginBottom: Spacing[3] },
  codeBtnText: { color: Colors.primary, fontWeight: Typography.weight.extrabold, fontSize: Typography.size.md },
  codeInput: { backgroundColor: Colors.background, borderRadius: Radius.md, borderWidth: 1.5, borderColor: Colors.border, paddingVertical: Spacing[3], paddingHorizontal: Spacing[5], fontSize: 24, fontWeight: Typography.weight.black, textAlign: "center", letterSpacing: 8, marginBottom: Spacing[3], color: Colors.textPrimary },
  link: { color: Colors.primary, fontWeight: Typography.weight.bold },
});
