// LOT 8 — Filtres avancés de recherche
import { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { VILLES_LEGACY } from "../data/geography";

export interface SearchFilterValues {
  city?: string;
  quartier?: string;
  isAvailable?: boolean;
  minRating?: number;
  maxPrice?: number;
  radiusKm?: number;
}

interface SearchFiltersProps {
  visible: boolean;
  values: SearchFilterValues;
  onApply: (values: SearchFilterValues) => void;
  onClose: () => void;
}

const RATING_OPTIONS = [null, 3, 3.5, 4, 4.5] as const;
const PRICE_OPTIONS = [null, 5000, 10000, 20000, 50000] as const;
const RADIUS_OPTIONS = [5, 10, 20, 50] as const;

export function SearchFilters({ visible, values, onApply, onClose }: SearchFiltersProps) {
  const [local, setLocal] = useState<SearchFilterValues>(values);

  function reset() {
    setLocal({});
  }

  function apply() {
    onApply(local);
    onClose();
  }

  const activeCount = [
    local.city, local.quartier,
    local.isAvailable,
    local.minRating, local.maxPrice, local.radiusKm
  ].filter(v => v != null && v !== false && v !== "").length;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.cancel}>Annuler</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Filtres{activeCount > 0 ? ` (${activeCount})` : ""}</Text>
          <TouchableOpacity onPress={reset}>
            <Text style={styles.reset}>Réinitialiser</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          {/* Disponibilité */}
          <View style={styles.row}>
            <Text style={styles.label}>Disponible maintenant</Text>
            <Switch
              value={local.isAvailable === true}
              onValueChange={v => setLocal(prev => ({ ...prev, isAvailable: v || undefined }))}
              trackColor={{ true: "#E67E22" }}
            />
          </View>

          {/* Note minimale */}
          <Text style={styles.sectionTitle}>Note minimale</Text>
          <View style={styles.pills}>
            {RATING_OPTIONS.map(r => (
              <TouchableOpacity
                key={String(r)}
                style={[styles.pill, local.minRating === r && styles.pillActive]}
                onPress={() => setLocal(prev => ({ ...prev, minRating: r ?? undefined }))}
              >
                <Text style={[styles.pillText, local.minRating === r && styles.pillActiveText]}>
                  {r == null ? "Toutes" : `≥ ${r}⭐`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Prix max */}
          <Text style={styles.sectionTitle}>Prix max (FCFA)</Text>
          <View style={styles.pills}>
            {PRICE_OPTIONS.map(p => (
              <TouchableOpacity
                key={String(p)}
                style={[styles.pill, local.maxPrice === p && styles.pillActive]}
                onPress={() => setLocal(prev => ({ ...prev, maxPrice: p ?? undefined }))}
              >
                <Text style={[styles.pillText, local.maxPrice === p && styles.pillActiveText]}>
                  {p == null ? "Tous" : `≤ ${(p / 1000).toFixed(0)}k`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Ville */}
          <Text style={styles.sectionTitle}>Ville</Text>
          <View style={styles.pills}>
            {["Toutes", ...VILLES_LEGACY].map(v => (
              <TouchableOpacity
                key={v}
                style={[styles.pill, (local.city ?? "") === (v === "Toutes" ? "" : v) && styles.pillActive]}
                onPress={() => setLocal(prev => ({
                  ...prev,
                  city: v === "Toutes" ? undefined : v,
                  quartier: undefined
                }))}
              >
                <Text style={[styles.pillText, (local.city ?? "") === (v === "Toutes" ? "" : v) && styles.pillActiveText]}>
                  {v}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Rayon (si géolocalisation active) */}
          <Text style={styles.sectionTitle}>Rayon de recherche</Text>
          <View style={styles.pills}>
            {RADIUS_OPTIONS.map(r => (
              <TouchableOpacity
                key={r}
                style={[styles.pill, local.radiusKm === r && styles.pillActive]}
                onPress={() => setLocal(prev => ({ ...prev, radiusKm: r }))}
              >
                <Text style={[styles.pillText, local.radiusKm === r && styles.pillActiveText]}>
                  {r} km
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.applyBtn} onPress={apply}>
            <Text style={styles.applyText}>Appliquer</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F0" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  cancel: { fontSize: 16, color: "#666" },
  title:  { fontSize: 17, fontWeight: "700", color: "#222" },
  reset:  { fontSize: 16, color: "#E67E22" },
  body: { flex: 1 },
  bodyContent: { padding: 20, gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  label: { fontSize: 16, color: "#333" },
  sectionTitle: { fontSize: 15, fontWeight: "600", color: "#444", marginTop: 16, marginBottom: 8 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#DDD",
    backgroundColor: "#fff",
  },
  pillActive: { backgroundColor: "#E67E22", borderColor: "#E67E22" },
  pillText: { fontSize: 14, color: "#555" },
  pillActiveText: { color: "#fff", fontWeight: "600" },
  footer: {
    padding: 20,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  applyBtn: {
    backgroundColor: "#E67E22",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  applyText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
