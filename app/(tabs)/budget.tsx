import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { getBudgetSummary } from '../../src/lib/loyalty';

const EXPENSE_LABELS: Record<string, string> = {
  service: 'Services', purchase: 'Achats', repair: 'Réparations',
  insurance: 'Assurances', other: 'Autres',
};

function formatXOF(amount: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'decimal', maximumFractionDigits: 0 }).format(amount) + ' XOF';
}

export default function BudgetScreen() {
  const { user } = useAuth();
  const [year] = useState(new Date().getFullYear());
  const [month, setMonth] = useState<number | undefined>(new Date().getMonth() + 1);
  const [data, setData] = useState<Awaited<ReturnType<typeof getBudgetSummary>>['data']>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBudget = useCallback(async () => {
    if (!user) return;
    const { data: result } = await getBudgetSummary(year, month);
    setData(result);
    setLoading(false);
    setRefreshing(false);
  }, [user, year, month]);

  useFocusEffect(useCallback(() => { loadBudget(); }, [loadBudget]));

  const MONTHS = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];

  if (!user) return null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#C8511B" />
      </View>
    );
  }

  const confirmed = data?.total_confirmed ?? 0;
  const declared = data?.total_declared ?? 0;
  const byType = data?.by_type ?? {};

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBudget(); }} />}
    >
      <Text style={styles.title}>Mes dépenses {year}</Text>

      {/* Sélecteur de mois */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.monthRow}>
        <TouchableOpacity
          style={[styles.monthChip, !month && styles.monthChipActive]}
          onPress={() => setMonth(undefined)}
        >
          <Text style={[styles.monthChipText, !month && styles.monthChipTextActive]}>Année</Text>
        </TouchableOpacity>
        {MONTHS.map((m, i) => (
          <TouchableOpacity
            key={i}
            style={[styles.monthChip, month === i + 1 && styles.monthChipActive]}
            onPress={() => setMonth(i + 1)}
          >
            <Text style={[styles.monthChipText, month === i + 1 && styles.monthChipTextActive]}>{m}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Totaux */}
      <View style={styles.totalRow}>
        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Confirmé</Text>
          <Text style={styles.totalAmount}>{formatXOF(confirmed)}</Text>
        </View>
        <View style={[styles.totalCard, styles.totalCardMuted]}>
          <Text style={styles.totalLabel}>Déclaré</Text>
          <Text style={[styles.totalAmount, styles.totalAmountMuted]}>{formatXOF(declared)}</Text>
        </View>
      </View>

      {/* Par type */}
      {Object.keys(byType).length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Par type de dépense</Text>
          {Object.entries(byType).map(([type, amount]) => (
            <View key={type} style={styles.typeRow}>
              <Text style={styles.typeName}>{EXPENSE_LABELS[type] ?? type}</Text>
              <Text style={styles.typeAmount}>{formatXOF(amount as number)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.emptySection}>
          <Text style={styles.emptyText}>Aucune dépense enregistrée pour cette période.</Text>
          <Text style={styles.emptyHint}>Les montants sont issus de vos réservations MEETISAN et de vos saisies manuelles.</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F6F3', paddingHorizontal: 16, paddingTop: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#1A1714', marginBottom: 16 },
  monthRow: { marginBottom: 16, flexGrow: 0 },
  monthChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#F0EDE8', marginRight: 6 },
  monthChipActive: { backgroundColor: '#C8511B' },
  monthChipText: { fontSize: 13, fontWeight: '600', color: '#5A534C' },
  monthChipTextActive: { color: '#FFF' },
  totalRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  totalCard: { flex: 1, backgroundColor: '#FFF', borderRadius: 10, padding: 16, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  totalCardMuted: { backgroundColor: '#F7F6F3', borderWidth: 1, borderColor: '#E3DDD6', elevation: 0 },
  totalLabel: { fontSize: 11, color: '#9B9188', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  totalAmount: { fontSize: 20, fontWeight: '800', color: '#1A1714' },
  totalAmountMuted: { color: '#5A534C' },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#9B9188', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  typeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0EDE8' },
  typeName: { fontSize: 14, color: '#1A1714', fontWeight: '500' },
  typeAmount: { fontSize: 14, color: '#1A1714', fontWeight: '700' },
  emptySection: { paddingVertical: 24, alignItems: 'center' },
  emptyText: { fontSize: 14, color: '#5A534C', textAlign: 'center' },
  emptyHint: { fontSize: 12, color: '#9B9188', textAlign: 'center', marginTop: 8 },
});
