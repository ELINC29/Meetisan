// LOT 15 — Documents et historique d'une réservation
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet,
  Text, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { getQuotesByBooking } from "../../src/lib/quotes";
import { getPaymentDeclarations, confirmPayment } from "../../src/lib/interventions";
import { PAYMENT_METHOD_LABELS } from "../../src/types/booking";
import type { Quote, PaymentDeclaration } from "../../src/types/booking";

function formatDate(val?: string | null) {
  if (!val) return "—";
  return new Date(val).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

function formatCfa(val: number) {
  return val.toLocaleString("fr-FR") + " FCFA";
}

export default function BookingDocumentsPage() {
  const router = useRouter();
  const auth = useAuth();
  const { id: bookingId } = useLocalSearchParams<{ id: string }>();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [payments, setPayments] = useState<PaymentDeclaration[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<"client" | "artisan" | null>(null);

  useEffect(() => { if (bookingId) load(); }, [bookingId]);

  const load = async () => {
    setLoading(true);
    const [q, p] = await Promise.all([
      getQuotesByBooking(bookingId!),
      getPaymentDeclarations(bookingId!),
    ]);
    setQuotes(q.quotes);
    setPayments(p.declarations);

    if (auth.user && q.quotes.length > 0) {
      setUserRole(q.quotes[0].client_id === auth.user.id ? "client" : "artisan");
    }
    setLoading(false);
  };

  const handleConfirmPayment = async (declarationId: string) => {
    Alert.alert("Confirmer le règlement", "Confirmez-vous avoir reçu ou effectué ce paiement ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Confirmer",
        onPress: async () => {
          setConfirming(declarationId);
          const { error } = await confirmPayment(declarationId);
          if (error) Alert.alert("Erreur", error);
          else { Alert.alert("Confirmé !"); await load(); }
          setConfirming(null);
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}><ActivityIndicator size="large" color="#E85D1F" /></View>
      </SafeAreaView>
    );
  }

  const acceptedQuote = quotes.find(q => q.status === "accepted");

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.header}>
          <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
            <Text style={s.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>Documents</Text>
        </View>

        {/* Récapitulatif devis accepté */}
        {acceptedQuote && (
          <View style={s.card}>
            <Text style={s.cardTitle}>📋 Devis accepté</Text>
            <Row label="Référence" value={acceptedQuote.reference} />
            <Row label="Montant total" value={formatCfa(acceptedQuote.total_amount_fcfa)} />
            {acceptedQuote.estimated_duration_hours != null && (
              <Row label="Durée estimée" value={`${acceptedQuote.estimated_duration_hours}h`} />
            )}
            {acceptedQuote.warranty_description && (
              <Row label="Garantie" value={acceptedQuote.warranty_description} />
            )}
            <Row label="Accepté le" value={formatDate(acceptedQuote.responded_at)} />

            <TouchableOpacity
              style={s.linkBtn}
              onPress={() => router.push(`/quotes/${bookingId}` as any)}
            >
              <Text style={s.linkBtnText}>Voir le devis complet →</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Historique de tous les devis */}
        {quotes.length > 0 && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Historique des devis ({quotes.length})</Text>
            {quotes.map(q => (
              <View key={q.id} style={s.historyRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.histRef}>{q.reference} — v{q.version}</Text>
                  <Text style={s.histMeta}>{q.status} · {formatCfa(q.total_amount_fcfa)}</Text>
                </View>
                <Text style={s.histDate}>{formatDate(q.created_at)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Déclarations de règlement */}
        <View style={s.card}>
          <Text style={s.cardTitle}>💳 Règlements déclarés</Text>

          {payments.length === 0 && (
            <Text style={s.emptyText}>Aucun règlement déclaré.</Text>
          )}

          {payments.map(p => (
            <View key={p.id} style={s.paymentItem}>
              <View style={s.paymentTop}>
                <Text style={s.paymentAmount}>{formatCfa(p.amount_fcfa)}</Text>
                <Text style={[s.paymentStatus,
                  { color: p.status === "confirmed" ? "#16a34a" : p.status === "disputed" ? "#dc2626" : "#F59E0B" }
                ]}>
                  {p.status === "confirmed" ? "✅ Confirmé" : p.status === "disputed" ? "⚠️ Contesté" : "⏳ En attente"}
                </Text>
              </View>
              <Text style={s.paymentMeta}>
                {PAYMENT_METHOD_LABELS[p.payment_method] ?? p.payment_method} · {p.declared_role === "client" ? "déclaré par le client" : "déclaré par l'artisan"}
              </Text>
              <Text style={s.paymentDate}>Le {formatDate(p.declared_at)}</Text>
              {p.notes && <Text style={s.paymentNotes}>{p.notes}</Text>}

              <Text style={s.disclaimer}>
                ⚠️ Ce règlement est déclaré par les parties — il n'est pas vérifié par MEETISAN.
              </Text>

              {p.status === "pending" && p.declared_by !== auth.user?.id && (
                <TouchableOpacity
                  style={s.confirmBtn}
                  onPress={() => handleConfirmPayment(p.id)}
                  disabled={confirming === p.id}
                >
                  <Text style={s.confirmBtnText}>
                    {confirming === p.id ? "..." : "Confirmer ce règlement"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ))}

          <TouchableOpacity
            style={s.linkBtn}
            onPress={() => router.push(`/booking/${bookingId}/payment` as any)}
          >
            <Text style={s.linkBtnText}>Déclarer un règlement →</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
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
  card: { backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 18, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: "900", color: "#1C1412", marginBottom: 12 },
  row: { flexDirection: "row", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: "#F3EDE8" },
  rowLabel: { fontSize: 13, color: "#8F837D", fontWeight: "700", width: 120 },
  rowValue: { fontSize: 13, color: "#1C1412", fontWeight: "600", flex: 1 },
  historyRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#F3EDE8" },
  histRef: { fontSize: 13, fontWeight: "800", color: "#1C1412" },
  histMeta: { fontSize: 12, color: "#8F837D" },
  histDate: { fontSize: 11, color: "#B2A39A" },
  paymentItem: { borderRadius: 14, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 14, marginBottom: 10 },
  paymentTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  paymentAmount: { fontSize: 18, fontWeight: "900", color: "#1C1412" },
  paymentStatus: { fontSize: 13, fontWeight: "700" },
  paymentMeta: { fontSize: 12, color: "#6F625C", marginBottom: 2 },
  paymentDate: { fontSize: 11, color: "#B2A39A" },
  paymentNotes: { fontSize: 12, color: "#6F625C", fontStyle: "italic", marginTop: 4 },
  disclaimer: { fontSize: 11, color: "#F59E0B", backgroundColor: "#FEF3C7", borderRadius: 8, padding: 8, marginTop: 8 },
  confirmBtn: { backgroundColor: "#E85D1F", borderRadius: 12, paddingVertical: 10, alignItems: "center", marginTop: 10 },
  confirmBtnText: { color: "white", fontWeight: "800", fontSize: 13 },
  linkBtn: { paddingVertical: 12, alignItems: "center" },
  linkBtnText: { color: "#E85D1F", fontWeight: "700", fontSize: 14 },
  emptyText: { color: "#8F837D", fontSize: 13, fontWeight: "600" },
});
