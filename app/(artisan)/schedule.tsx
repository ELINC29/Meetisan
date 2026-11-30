// LOT 5 — Calendrier / disponibilités artisan
import { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet,
  Switch, Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import type { ArtisanSchedule, ArtisanUnavailability } from "../../src/types/booking";

const DAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const DEFAULT_HOURS: Record<number, { start: string; end: string }> = {
  1: { start: "08:00", end: "18:00" },
  2: { start: "08:00", end: "18:00" },
  3: { start: "08:00", end: "18:00" },
  4: { start: "08:00", end: "18:00" },
  5: { start: "08:00", end: "18:00" },
  6: { start: "08:00", end: "13:00" },
};

export default function ArtisanSchedulePage() {
  const auth = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [artisanId, setArtisanId] = useState<string | null>(null);
  const [schedules, setSchedules] = useState<ArtisanSchedule[]>([]);
  const [unavailabilities, setUnavailabilities] = useState<ArtisanUnavailability[]>([]);
  const [newUnavailStart, setNewUnavailStart] = useState("");
  const [newUnavailEnd, setNewUnavailEnd] = useState("");
  const [newUnavailReason, setNewUnavailReason] = useState("");

  useEffect(() => { load(); }, [auth.user]);

  const load = async () => {
    if (!auth.user) return;
    setLoading(true);
    const { supabase } = await import("../../src/lib/supabase");
    const { data: artisan } = await supabase.from("artisans").select("id").eq("user_id", auth.user.id).maybeSingle();
    if (!artisan?.id) { setLoading(false); return; }
    setArtisanId(artisan.id);

    const [sched, unavail] = await Promise.all([
      supabase.from("artisan_schedules").select("*").eq("artisan_id", artisan.id),
      supabase.from("artisan_unavailability").select("*").eq("artisan_id", artisan.id).order("start_at"),
    ]);

    setSchedules((sched.data ?? []) as ArtisanSchedule[]);
    setUnavailabilities((unavail.data ?? []) as ArtisanUnavailability[]);
    setLoading(false);
  };

  const getSchedule = (day: number) =>
    schedules.find(s => s.day_of_week === day);

  const toggleDay = async (day: number) => {
    if (!artisanId) return;
    const { supabase } = await import("../../src/lib/supabase");
    const existing = getSchedule(day);
    if (existing) {
      await supabase.from("artisan_schedules")
        .update({ is_active: !existing.is_active })
        .eq("id", existing.id);
    } else {
      const defaults = DEFAULT_HOURS[day] ?? { start: "08:00", end: "18:00" };
      await supabase.from("artisan_schedules").insert([{
        artisan_id: artisanId,
        day_of_week: day,
        start_time: defaults.start,
        end_time: defaults.end,
        is_active: true,
      }]);
    }
    await load();
  };

  const addUnavailability = async () => {
    if (!artisanId || !newUnavailStart || !newUnavailEnd) {
      Alert.alert("Champs requis", "Renseignez les dates de début et de fin.");
      return;
    }
    setSaving(true);
    const { supabase } = await import("../../src/lib/supabase");
    const { error } = await supabase.from("artisan_unavailability").insert([{
      artisan_id: artisanId,
      start_at: new Date(newUnavailStart).toISOString(),
      end_at: new Date(newUnavailEnd).toISOString(),
      reason: newUnavailReason.trim() || null,
    }]);
    setSaving(false);
    if (error) { Alert.alert("Erreur", error.message); return; }
    setNewUnavailStart(""); setNewUnavailEnd(""); setNewUnavailReason("");
    await load();
  };

  const deleteUnavailability = async (id: string) => {
    const { supabase } = await import("../../src/lib/supabase");
    await supabase.from("artisan_unavailability").delete().eq("id", id);
    await load();
  };

  if (loading) return (
    <SafeAreaView style={s.safe}>
      <View style={s.center}><ActivityIndicator size="large" color="#E85D1F" /></View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Text style={s.pageTitle}>Mon calendrier</Text>
        <Text style={s.subtitle}>Définissez vos jours et heures de disponibilité.</Text>

        {/* Horaires hebdomadaires */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Horaires de travail</Text>
          {DAYS.map((dayLabel, dayIdx) => {
            const sched = getSchedule(dayIdx);
            const isActive = sched?.is_active ?? false;
            return (
              <View key={dayIdx} style={s.dayRow}>
                <Switch
                  value={isActive}
                  onValueChange={() => toggleDay(dayIdx)}
                  trackColor={{ true: "#E85D1F" }}
                />
                <Text style={[s.dayLabel, !isActive && s.dayLabelOff]}>{dayLabel}</Text>
                {isActive && sched && (
                  <Text style={s.dayHours}>{sched.start_time} → {sched.end_time}</Text>
                )}
                {!isActive && dayIdx !== 0 && (
                  <Text style={s.dayOff}>Indisponible</Text>
                )}
                {dayIdx === 0 && (
                  <Text style={s.dayOff}>Repos (dimanche)</Text>
                )}
              </View>
            );
          })}
        </View>

        {/* Indisponibilités */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Périodes d'indisponibilité</Text>

          <Text style={s.label}>Début (AAAA-MM-JJ)</Text>
          <TextInput
            style={s.input}
            value={newUnavailStart}
            onChangeText={setNewUnavailStart}
            placeholder="2026-12-25"
            placeholderTextColor="#B2A39A"
          />
          <Text style={s.label}>Fin (AAAA-MM-JJ)</Text>
          <TextInput
            style={s.input}
            value={newUnavailEnd}
            onChangeText={setNewUnavailEnd}
            placeholder="2027-01-02"
            placeholderTextColor="#B2A39A"
          />
          <Text style={s.label}>Motif (facultatif)</Text>
          <TextInput
            style={s.input}
            value={newUnavailReason}
            onChangeText={setNewUnavailReason}
            placeholder="Congés, déplacement..."
            placeholderTextColor="#B2A39A"
          />
          <TouchableOpacity style={s.addBtn} onPress={addUnavailability} disabled={saving}>
            <Text style={s.addBtnText}>{saving ? "Enregistrement..." : "Ajouter une période"}</Text>
          </TouchableOpacity>
        </View>

        {unavailabilities.length > 0 && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Périodes enregistrées</Text>
            {unavailabilities.map(u => (
              <View key={u.id} style={s.unavailRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.unavailDates}>
                    {new Date(u.start_at).toLocaleDateString("fr-FR")} → {new Date(u.end_at).toLocaleDateString("fr-FR")}
                  </Text>
                  {u.reason && <Text style={s.unavailReason}>{u.reason}</Text>}
                </View>
                <TouchableOpacity onPress={() => deleteUnavailability(u.id)}>
                  <Text style={s.deleteBtn}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F1EA" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { padding: 18, paddingBottom: 48 },
  pageTitle: { fontSize: 28, fontWeight: "900", color: "#1C1412", marginBottom: 4 },
  subtitle: { fontSize: 14, color: "#8F837D", fontWeight: "600", marginBottom: 20 },
  card: { backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: "#E7D8CF", padding: 18, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: "900", color: "#1C1412", marginBottom: 14 },
  dayRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F3EDE8", gap: 10 },
  dayLabel: { fontSize: 14, fontWeight: "800", color: "#1C1412", width: 36 },
  dayLabelOff: { color: "#B2A39A" },
  dayHours: { fontSize: 13, color: "#6F625C", fontWeight: "600" },
  dayOff: { fontSize: 12, color: "#B2A39A" },
  label: { fontSize: 13, fontWeight: "800", color: "#1C1412", marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: "#F6F1EA", borderRadius: 12, borderWidth: 1.5, borderColor: "#E7D8CF", paddingHorizontal: 14, paddingVertical: 12, color: "#1C1412", fontSize: 15 },
  addBtn: { backgroundColor: "#E85D1F", borderRadius: 14, paddingVertical: 14, alignItems: "center", marginTop: 14 },
  addBtnText: { color: "white", fontWeight: "900", fontSize: 14 },
  unavailRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F3EDE8" },
  unavailDates: { fontSize: 13, fontWeight: "700", color: "#1C1412" },
  unavailReason: { fontSize: 12, color: "#8F837D", marginTop: 2 },
  deleteBtn: { color: "#dc2626", fontWeight: "900", fontSize: 16, paddingHorizontal: 8 },
});
