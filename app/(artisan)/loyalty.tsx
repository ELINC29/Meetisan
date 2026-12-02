import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { supabase } from '../../src/lib/supabase';

interface BookingRow {
  id: string;
  client_id: string;
  status: string;
  created_at: string;
  profiles?: { first_name: string | null; last_name: string | null };
}

interface RecurringClient {
  client_id: string;
  name: string;
  booking_count: number;
  last_booking: string;
}

interface ArtisanLoyaltyStats {
  total_clients: number;
  recurring_clients: number;
  total_bookings: number;
  avg_rating: number | null;
  recurring: RecurringClient[];
}

export default function ArtisanLoyaltyScreen() {
  const { user } = useAuth();
  const [stats, setStats] = useState<ArtisanLoyaltyStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async () => {
    if (!user?.id) return;

    const { data: bookings, error } = await supabase
      .from('bookings')
      .select('id, client_id, status, created_at, profiles:client_id(first_name, last_name)')
      .eq('artisan_id', user.id)
      .in('status', ['completed', 'confirmed'])
      .order('created_at', { ascending: false });

    if (error || !bookings) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const clientMap = new Map<string, { name: string; dates: string[] }>();
    for (const b of (bookings as unknown as BookingRow[])) {
      const existing = clientMap.get(b.client_id);
      const name = b.profiles
        ? [b.profiles.first_name, b.profiles.last_name].filter(Boolean).join(' ') || 'Client'
        : 'Client';
      if (existing) {
        existing.dates.push(b.created_at);
      } else {
        clientMap.set(b.client_id, { name, dates: [b.created_at] });
      }
    }

    const recurring: RecurringClient[] = Array.from(clientMap.entries())
      .filter(([, v]) => v.dates.length >= 2)
      .map(([client_id, v]) => ({
        client_id,
        name: v.name,
        booking_count: v.dates.length,
        last_booking: v.dates[0],
      }))
      .sort((a, b) => b.booking_count - a.booking_count);

    const { data: reviewData } = await supabase
      .from('reviews')
      .select('rating')
      .eq('artisan_id', user.id);

    const avg = reviewData && reviewData.length > 0
      ? reviewData.reduce((s, r) => s + r.rating, 0) / reviewData.length
      : null;

    setStats({
      total_clients: clientMap.size,
      recurring_clients: recurring.length,
      total_bookings: bookings.length,
      avg_rating: avg,
      recurring,
    });
    setLoading(false);
    setRefreshing(false);
  }, [user?.id]);

  useFocusEffect(useCallback(() => { loadStats(); }, [loadStats]));

  if (!user) return null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#C8511B" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadStats(); }} />}
    >
      <Text style={styles.title}>Fidélisation clients</Text>

      {/* KPIs */}
      <View style={styles.kpiRow}>
        {[
          { label: 'Clients uniques', value: stats?.total_clients ?? 0 },
          { label: 'Clients fidèles', value: stats?.recurring_clients ?? 0 },
          { label: 'Interventions', value: stats?.total_bookings ?? 0 },
          { label: 'Note moy.', value: stats?.avg_rating ? stats.avg_rating.toFixed(1) + ' ★' : '—' },
        ].map((kpi) => (
          <View key={kpi.label} style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{kpi.value}</Text>
            <Text style={styles.kpiLabel}>{kpi.label}</Text>
          </View>
        ))}
      </View>

      {/* Clients récurrents */}
      <Text style={styles.sectionTitle}>Clients récurrents</Text>
      {!stats?.recurring.length ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Aucun client récurrent pour l'instant.</Text>
          <Text style={styles.emptyHint}>Un client est considéré fidèle à partir de 2 interventions.</Text>
        </View>
      ) : (
        stats.recurring.map((c) => (
          <View key={c.client_id} style={styles.clientCard}>
            <View style={styles.clientAvatar}>
              <Text style={styles.clientInitial}>{c.name[0]?.toUpperCase() ?? '?'}</Text>
            </View>
            <View style={styles.clientInfo}>
              <Text style={styles.clientName}>{c.name}</Text>
              <Text style={styles.clientMeta}>
                {c.booking_count} intervention{c.booking_count > 1 ? 's' : ''} · dernière le {new Date(c.last_booking).toLocaleDateString('fr-FR')}
              </Text>
            </View>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{c.booking_count}×</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F6F3', paddingHorizontal: 16, paddingTop: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#1A1714', marginBottom: 16 },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  kpiCard: { flex: 1, minWidth: 80, backgroundColor: '#FFF', borderRadius: 10, padding: 12, alignItems: 'center', elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  kpiValue: { fontSize: 20, fontWeight: '800', color: '#C8511B', marginBottom: 2 },
  kpiLabel: { fontSize: 10, fontWeight: '600', color: '#9B9188', textTransform: 'uppercase', textAlign: 'center' },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#9B9188', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 },
  empty: { paddingVertical: 24, alignItems: 'center' },
  emptyText: { fontSize: 14, color: '#5A534C', textAlign: 'center' },
  emptyHint: { fontSize: 12, color: '#9B9188', textAlign: 'center', marginTop: 6 },
  clientCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  clientAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FEF0E8', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  clientInitial: { fontSize: 16, fontWeight: '700', color: '#C8511B' },
  clientInfo: { flex: 1 },
  clientName: { fontSize: 15, fontWeight: '600', color: '#1A1714', marginBottom: 2 },
  clientMeta: { fontSize: 12, color: '#9B9188' },
  countBadge: { backgroundColor: '#FEF0E8', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  countBadgeText: { fontSize: 13, fontWeight: '700', color: '#C8511B' },
});
