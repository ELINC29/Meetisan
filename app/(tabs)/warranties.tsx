import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { getMyWarranties, getDaysUntilExpiry, isWarrantyExpiringSoon } from '../../src/lib/maintenance';
import type { Warranty } from '../../src/types/home';

const WARRANTY_LABELS: Record<string, string> = {
  manufacturer: 'Fabricant', artisan: 'Artisan', retailer: 'Revendeur',
  extended: 'Étendue', other: 'Autre',
};

export default function WarrantiesScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadWarranties = useCallback(async () => {
    if (!user) return;
    const { data } = await getMyWarranties({ status: 'active' });
    setWarranties(data ?? []);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadWarranties(); }, [loadWarranties]));

  if (!user) return null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#C8511B" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Garanties</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push('/warranty-form' as never)}
          accessibilityLabel="Ajouter une garantie"
        >
          <Text style={styles.addBtnText}>+ Ajouter</Text>
        </TouchableOpacity>
      </View>

      {warranties.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Aucune garantie active</Text>
          <Text style={styles.emptyText}>
            Enregistrez vos garanties pour ne pas manquer leur expiration.
          </Text>
        </View>
      ) : (
        <FlatList
          data={warranties}
          keyExtractor={(w) => w.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadWarranties(); }} />}
          renderItem={({ item }) => {
            const days = getDaysUntilExpiry(item.end_date);
            const expiringSoon = isWarrantyExpiringSoon(item.end_date);
            return (
              <View style={[styles.card, expiringSoon && styles.cardUrgent]}>
                <View style={styles.cardTop}>
                  <View style={styles.typeBadge}>
                    <Text style={styles.typeBadgeText}>{WARRANTY_LABELS[item.warranty_type] ?? item.warranty_type}</Text>
                  </View>
                  {expiringSoon && (
                    <View style={styles.urgentBadge}>
                      <Text style={styles.urgentText}>Expire dans {days} j</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.warrantyTitle}>{item.title}</Text>
                <Text style={styles.warrantyDates}>
                  Du {new Date(item.start_date).toLocaleDateString('fr-FR')} au {new Date(item.end_date).toLocaleDateString('fr-FR')}
                </Text>
                {item.conditions ? (
                  <Text style={styles.warrantyConditions} numberOfLines={2}>{item.conditions}</Text>
                ) : null}
              </View>
            );
          }}
          contentContainerStyle={{ paddingBottom: 32 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F6F3', paddingHorizontal: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 20 },
  title: { fontSize: 22, fontWeight: '700', color: '#1A1714' },
  addBtn: { backgroundColor: '#C8511B', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnText: { color: '#FFF', fontWeight: '600', fontSize: 14 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1A1714', marginBottom: 8, textAlign: 'center' },
  emptyText: { fontSize: 14, color: '#5A534C', textAlign: 'center', lineHeight: 20 },
  card: { backgroundColor: '#FFF', borderRadius: 10, padding: 14, marginBottom: 10, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  cardUrgent: { borderLeftWidth: 3, borderLeftColor: '#C8511B' },
  cardTop: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  typeBadge: { backgroundColor: '#F0EDE8', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  typeBadgeText: { fontSize: 11, color: '#5A534C', fontWeight: '600' },
  urgentBadge: { backgroundColor: '#FEF0E8', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  urgentText: { fontSize: 11, color: '#C8511B', fontWeight: '600' },
  warrantyTitle: { fontSize: 15, fontWeight: '700', color: '#1A1714', marginBottom: 4 },
  warrantyDates: { fontSize: 13, color: '#5A534C' },
  warrantyConditions: { fontSize: 12, color: '#9B9188', marginTop: 4 },
});
