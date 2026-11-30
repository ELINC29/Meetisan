// LOT 7-8 — Détail et gestion d'un devis
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet,
  Text, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { getQuotesByBooking, respondToQuote, sendQuote } from "../../src/lib/quotes";
import type { Quote } from "../../src/types/booking";

function formatDate(val?: string | null) {
  if (!val) return "—";
  return new Date(val).toLocaleDateString("fr-FR", { dateStyle: "long" });
}

function statusColor(status: Quote["status"]): string {
  if (status === "accepted") return "#16a34a";
  if (["rejected", "expired", "superseded"].includes(status)) return "#dc2626";
  if (status === "sent") return "#E85D1F";
  return "#6B7280";
}

function statusLabel(status: Quote["status"]): string {
  const labels: Record<Quote["status"], string> = {
    draft:      "Brouillon",
    sent:       "Envoyé",
    accepted:   "Accepté",
    rejected:   "Refusé",
    expired:    "Expiré",
    superseded: "Remplacé",
  };
  return labels[status] ?? status;
}

export default function QuoteDetailPage() {
  const router = useRouter();
  const auth = useAuth();
  const { id: bookingId } = useLocalSearchParams<{ id: string }>();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [userRole, setUserRole] = useState<"client" | "artisan" | null>(null);

  useEffect(() => {
    if (bookingId) load();
  }, [bookingId]);

  const load = async () => {
    setLoading(true);
    const { quotes: q, error } = await getQuotesByBooking(bookingId!);
    if (!error) setQuotes(q);

    if (auth.user && q.length > 0) {
      if (q[0].client_id === auth.user.id) {
        setUserRole("client");
      } else {
        const { supabase } = await import("../../src/lib/supabase");
        const { data } = await supabase
          .from("artisans").select("id").eq("user_id", auth.user.id).maybeSingle();
        if (data?.id === q[0].artisan_id) setUserRole("artisan");
      }
    }
    setLoading(false);
  };

  const handleSend = async (quoteId: string) => {
    Alert.alert("Envoyer le devis", "Envoyer ce devis au client ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Envoyer",
        onPress: async () => {
          setUpdating(true);
          const { error } = await sendQuote(quoteId);
          if (error) Alert.alert("Erreur", error);
          else { Alert.alert("Envoyé !"); await load(); }
          setUpdating(false);
        },
      },
    ]);
  };

  const handleRespond = async (quoteId: string, response: "accepted" | "rejected") => {
    const label = response === "accepted" ? "Accepter ce devis ?" : "Refuser ce devis ?";
    Alert.alert(label, response === "accepted"
      ? "Le devis sera accepté et ne pourra plus être modifié."
      : "Le devis sera refusé.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: response === "accepted" ? "Accepter" : "Refuser",
          style: response === "rejected" ? "destructive" : "default",
          onPress: async () => {
            setUpdating(true);
            const { error } = await respondToQuote(quoteId, response);
            if (error) Alert.alert("Erreur", error);
            else {
              Alert.alert(response === "accepted" ? "Devis accepté !" : "Devis refusé.");
              await load();
            }
            setUpdating(false);
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}><ActivityIndicator size="large" color="#E85D1F" /></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.header}>
          <TouchableOpacity style={s.backBtn} onPress={() => router.back()}>
            <Text style={s.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={s.headerTitle}>Devis</Text>
        </View>

        {quotes.length === 0 && (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>Aucun devis pour cette réservation.</Text>
            {userRole === "artisan" && (
              <TouchableOpacity
                style={s.submitBtn}
                onPress={() => router.push(`/quotes/editor/${bookingId}` as any)}
              >
                <Text style={s.submitBtnText}>Créer un devis</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {quotes.map((quote) => (
          <View key={quote.id} style={s.quoteCard}>
            <View style={s.quoteHeader}>
              <Text style={s.quoteRef}>{quote.reference}</Text>
              <Text style={[s.quoteBadge, { color: statusColor(quote.status) }]}>
                {statusLabel(quote.status)}
              </Text>
            </View>
            <Text style={s.versionText}>Version {quote.version}</Text>

            {quote.description && <Text style={s.desc}>{quote.description}</Text>}
            {quote.valid_until && (
              <Text style={s.meta}>Valable jusqu'au {formatDate(quote.valid_until)}</Text>
            )}
            {quote.estimated_duration_hours != null && (
              <Text style={s.meta}>Durée estimée : {quote.estimated_duration_hours}h</Text>
            )}

            {/* Lignes */}
            {quote.items && quote.items.length > 0 && (
              <View style={s.itemsSection}>
                <Text style={s.itemsTitle}>Détail des prestations</Text>
                {quote.items.map((item) => (
                  <View key={item.id} style={s.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemDesc}>{item.description}</Text>
                      <Text style={s.itemMeta}>{item.quantity} × {item.unit_price_fcfa.toLocaleString("fr-FR")} FCFA</Text>
                    </View>
                    <Text style={s.itemTotal}>{item.total_price_fcfa.toLocaleString("fr-FR")} FCFA</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Totaux */}
            <View style={s.totals}>
              {quote.subtotal_labor_fcfa > 0 && (
                <TotalRow label="Main-d'œuvre" value={quote.subtotal_labor_fcfa} />
              )}
              {quote.subtotal_material_fcfa > 0 && (
                <TotalRow label="Matériaux" value={quote.subtotal_material_fcfa} />
              )}
              {quote.subtotal_travel_fcfa > 0 && (
                <TotalRow label="Déplacement" value={quote.subtotal_travel_fcfa} />
              )}
              {quote.discount_amount_fcfa > 0 && (
                <TotalRow label="Remise" value={-quote.discount_amount_fcfa} />
              )}
              <View style={s.totalFinal}>
                <Text style={s.totalFinalLabel}>Total</Text>
                <Text style={s.totalFinalValue}>{quote.total_amount_fcfa.toLocaleString("fr-FR")} FCFA</Text>
              </View>
            </View>

            {quote.conditions && (
              <Text style={s.conditions}>Conditions : {quote.conditions}</Text>
            )}
            {quote.warranty_description && (
              <Text style={s.conditions}>Garantie : {quote.warranty_description}</Text>
            )}

            {/* Actions artisan */}
            {userRole === "artisan" && quote.status === "draft" && (
              <TouchableOpacity
                style={[s.btn, { backgroundColor: "#E85D1F" }]}
                onPress={() => handleSend(quote.id)}
                disabled={updating}
              >
                <Text style={s.btnText}>Envoyer au client</Text>
              </TouchableOpacity>
            )}

            {/* Actions client */}
            {userRole === "client" && quote.status === "sent" && (
              <View style={s.actionRow}>
                <TouchableOpacity
                  style={[s.btn, s.rejectBtn]}
                  onPress={() => handleRespond(quote.id, "rejected")}
                  disabled={updating}
                >
                  <Text style={[s.btnText, { color: "#dc2626" }]}>Refuser</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.btn, { backgroundColor: "#16a34a" }]}
                  onPress={() => handleRespond(quote.id, "accepted")}
                  disabled={updating}
                >
                  <Text style={s.btnText}>Accepter</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}

        {userRole === "artisan" && (
          <TouchableOpacity
            style={[s.submitBtn, { marginTop: 8 }]}
            onPress={() => router.push(`/quotes/editor/${bookingId}` as any)}
          >
            <Text style={s.submitBtnText}>+ Nouveau devis</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TotalRow({ label, value }: { label: string; value: number }) {
  return (
    <View style={s.totalRow}>
      <Text style={s.totalLabel}>{label}</Text>
      <Text style={[s.totalValue, value < 0 && { color: "#16a34a" }]}>
        {value > 0 ? `+${value.toLocaleString("fr-FR")}` : value.toLocaleString("fr-FR")} FCFA
      </Text>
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
  emptyCard: { backgroundColor: "white", borderRadius: 20, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 20, alignItems: "center", gap: 14 },
  emptyText: { color: "#8F837D", fontSize: 14, fontWeight: "600" },
  quoteCard: { backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 18, marginBottom: 16 },
  quoteHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  quoteRef: { fontSize: 16, fontWeight: "900", color: "#1C1412" },
  quoteBadge: { fontSize: 13, fontWeight: "800" },
  versionText: { fontSize: 11, color: "#8F837D", marginBottom: 10 },
  desc: { fontSize: 14, color: "#3A2E2A", lineHeight: 20, marginBottom: 8 },
  meta: { fontSize: 13, color: "#6F625C", marginBottom: 4 },
  itemsSection: { marginTop: 12, marginBottom: 12 },
  itemsTitle: { fontSize: 13, fontWeight: "800", color: "#1C1412", marginBottom: 8 },
  itemRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#F3EDE8" },
  itemDesc: { fontSize: 13, fontWeight: "700", color: "#1C1412" },
  itemMeta: { fontSize: 12, color: "#8F837D" },
  itemTotal: { fontSize: 14, fontWeight: "800", color: "#1C1412" },
  totals: { borderTopWidth: 2, borderTopColor: "#E7D8CF", paddingTop: 12, marginTop: 4 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  totalLabel: { fontSize: 13, color: "#6F625C", fontWeight: "600" },
  totalValue: { fontSize: 13, fontWeight: "700", color: "#1C1412" },
  totalFinal: { flexDirection: "row", justifyContent: "space-between", paddingTop: 10, marginTop: 6, borderTopWidth: 1.5, borderTopColor: "#E7D8CF" },
  totalFinalLabel: { fontSize: 16, fontWeight: "900", color: "#1C1412" },
  totalFinalValue: { fontSize: 18, fontWeight: "900", color: "#E85D1F" },
  conditions: { fontSize: 12, color: "#8F837D", fontStyle: "italic", marginTop: 10 },
  btn: { paddingVertical: 14, borderRadius: 14, alignItems: "center", flex: 1 },
  btnText: { color: "white", fontWeight: "800", fontSize: 14 },
  rejectBtn: { backgroundColor: "#fee2e2", borderWidth: 1.5, borderColor: "#fca5a5" },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  submitBtn: { backgroundColor: "#E85D1F", borderRadius: 16, paddingVertical: 16, alignItems: "center" },
  submitBtnText: { color: "white", fontWeight: "900", fontSize: 15 },
});
