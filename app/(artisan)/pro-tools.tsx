import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { supabase } from '../../src/lib/supabase';

interface ArtisanStats {
  total_bookings: number;
  completed_bookings: number;
  pending_bookings: number;
  avg_rating: number | null;
  declared_revenue_xof: number;
  verified_revenue_xof: number;
  recurring_clients: number;
  total_clients: number;
}

interface BookingSummary {
  id: string;
  status: string;
  created_at: string;
  client_name: string;
  service: string | null;
  amount_xof: number | null;
}

export default function ProToolsScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<ArtisanStats | null>(null);
  const [recentBookings, setRecentBookings] = useState<BookingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;

    const artisanRes = await supabase
      .from('artisans')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!artisanRes.data) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const artisanId = artisanRes.data.id;

    const [bookingsRes, reviewsRes] = await Promise.all([
      supabase
        .from('bookings')
        .select('id, status, created_at, client_id, service_description, final_price_xof')
        .eq('artisan_id', artisanId)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('reviews')
        .select('rating')
        .eq('artisan_id', artisanId),
    ]);

    const bookings = bookingsRes.data ?? [];
    const reviews = reviewsRes.data ?? [];

    const completed = bookings.filter(b => b.status === 'completed');
    const pending = bookings.filter(b => ['pending', 'accepted', 'in_progress'].includes(b.status));
    const clientCounts: Record<string, number> = {};
    bookings.forEach(b => {
      if (b.client_id) clientCounts[b.client_id] = (clientCounts[b.client_id] ?? 0) + 1;
    });
    const recurring = Object.values(clientCounts).filter(c => c >= 2).length;
    const totalClients = Object.keys(clientCounts).length;
    const declaredRevenue = completed.reduce((s, b) => s + (b.final_price_xof ?? 0), 0);
    const avgRating = reviews.length > 0
      ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
      : null;

    setStats({
      total_bookings: bookings.length,
      completed_bookings: completed.length,
      pending_bookings: pending.length,
      avg_rating: avgRating,
      declared_revenue_xof: declaredRevenue,
      verified_revenue_xof: 0, // Only verified once payments confirmed by MEETISAN
      recurring_clients: recurring,
      total_clients: totalClients,
    });

    // Client names for recent bookings (simplified)
    const recent = bookings.slice(0, 10).map(b => ({
      id: b.id,
      status: b.status,
      created_at: b.created_at,
      client_name: 'Client',
      service: b.service_description ?? null,
      amount_xof: b.final_price_xof ?? null,
    }));
    setRecentBookings(recent);

    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!user) return null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#C8511B" />
      </View>
    );
  }

  const STATUS_LABELS: Record<string, string> = {
    pending: 'En attente', accepted: 'Acceptée', in_progress: 'En cours',
    completed: 'Terminée', cancelled: 'Annulée', disputed: 'Litige',
  };
  const STATUS_COLORS: Record<string, string> = {
    pending: '#D97706', accepted: '#1A5FA8', in_progress: '#7C3AED',
    completed: '#1D7A4F', cancelled: '#9B9188', disputed: '#C8511B',
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Outils Pro</Text>
        <Text style={styles.subtitle}>Tableau de bord professionnel</Text>
      </View>

      {/* KPIs */}
      {stats && (
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{stats.total_bookings}</Text>
            <Text style={styles.kpiLabel}>Réservations</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{stats.completed_bookings}</Text>
            <Text style={styles.kpiLabel}>Terminées</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#D97706' }]}>{stats.pending_bookings}</Text>
            <Text style={styles.kpiLabel}>En attente</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#1D7A4F' }]}>
              {stats.avg_rating != null ? stats.avg_rating.toFixed(1) : '—'}
            </Text>
            <Text style={styles.kpiLabel}>Note moy.</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{stats.total_clients}</Text>
            <Text style={styles.kpiLabel}>Clients</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: '#1A5FA8' }]}>{stats.recurring_clients}</Text>
            <Text style={styles.kpiLabel}>Fidèles</Text>
          </View>
        </View>
      )}

      {/* Revenue Note */}
      {stats && (
        <View style={styles.revenueCard}>
          <Text style={styles.revenueLabel}>Chiffre d'affaires déclaré</Text>
          <Text style={styles.revenueValue}>{stats.declared_revenue_xof.toLocaleString('fr-FR')} FCFA</Text>
          <Text style={styles.revenueNote}>
            Montant basé sur les interventions terminées. Les encaissements réels peuvent différer.
          </Text>
        </View>
      )}

      {/* Quick actions */}
      <View style={styles.actionsSection}>
        <Text style={styles.sectionTitle}>Actions rapides</Text>
        <View style={styles.actionsGrid}>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/(artisan)/loyalty' as never)}
            accessibilityLabel="Rétention clients"
          >
            <Text style={styles.actionIcon}>👥</Text>
            <Text style={styles.actionLabel}>Fidélisation</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/plans' as never)}
            accessibilityLabel="Voir les offres"
          >
            <Text style={styles.actionIcon}>⭐</Text>
            <Text style={styles.actionLabel}>Offres PRO</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/subscription' as never)}
            accessibilityLabel="Mon abonnement"
          >
            <Text style={styles.actionIcon}>📋</Text>
            <Text style={styles.actionLabel}>Abonnement</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => router.push('/boosts' as never)}
            accessibilityLabel="Boosts de visibilité"
          >
            <Text style={styles.actionIcon}>🚀</Text>
            <Text style={styles.actionLabel}>Boosts</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Réservations récentes */}
      <View style={styles.recentSection}>
        <Text style={styles.sectionTitle}>Réservations récentes</Text>
        {recentBookings.length === 0 ? (
          <Text style={styles.emptyText}>Aucune réservation.</Text>
        ) : (
          recentBookings.map((b) => {
            const color = STATUS_COLORS[b.status] ?? '#9B9188';
            return (
              <View key={b.id} style={styles.bookingCard}>
                <View style={styles.bookingRow}>
                  <Text style={styles.bookingClient}>{b.client_name}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: color + '20' }]}>
                    <Text style={[styles.statusText, { color }]}>
                      {STATUS_LABELS[b.status] ?? b.status}
                    </Text>
                  </View>
                </View>
                {b.service && <Text style={styles.bookingService} numberOfLines={1}>{b.service}</Text>}
                <View style={styles.bookingMeta}>
                  <Text style={styles.bookingDate}>{new Date(b.created_at).toLocaleDateString('fr-FR')}</Text>
                  {b.amount_xof != null && (
                    <Text style={styles.bookingAmount}>{b.amount_xof.toLocaleString('fr-FR')} FCFA</Text>
                  )}
                </View>
              </View>
            );
          })
        )}
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F6F3' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '700', color: '#1A1714' },
  subtitle: { fontSize: 14, color: '#5A534C' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, gap: 8, marginBottom: 16 },
  kpiCard: { flex: 1, minWidth: '30%', backgroundColor: '#FFF', borderRadius: 10, padding: 12, alignItems: 'center', elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2 },
  kpiValue: { fontSize: 22, fontWeight: '800', color: '#1A1714' },
  kpiLabel: { fontSize: 11, color: '#9B9188', marginTop: 2, textAlign: 'center' },
  revenueCard: { marginHorizontal: 16, backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 16, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  revenueLabel: { fontSize: 13, color: '#5A534C', fontWeight: '600' },
  revenueValue: { fontSize: 24, fontWeight: '800', color: '#1D7A4F', marginTop: 4 },
  revenueNote: { fontSize: 11, color: '#9B9188', marginTop: 6, fontStyle: 'italic', lineHeight: 16 },
  actionsSection: { paddingHorizontal: 16, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1A1714', marginBottom: 10 },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionCard: { flex: 1, minWidth: '45%', backgroundColor: '#FFF', borderRadius: 10, padding: 14, alignItems: 'center', elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2 },
  actionIcon: { fontSize: 24, marginBottom: 6 },
  actionLabel: { fontSize: 12, fontWeight: '600', color: '#1A1714', textAlign: 'center' },
  recentSection: { paddingHorizontal: 16, marginBottom: 16 },
  emptyText: { textAlign: 'center', color: '#9B9188', fontSize: 14, marginTop: 12 },
  bookingCard: { backgroundColor: '#FFF', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2 },
  bookingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bookingClient: { fontSize: 14, fontWeight: '700', color: '#1A1714' },
  statusBadge: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 11, fontWeight: '600' },
  bookingService: { fontSize: 12, color: '#5A534C', marginTop: 2 },
  bookingMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  bookingDate: { fontSize: 11, color: '#9B9188' },
  bookingAmount: { fontSize: 12, fontWeight: '600', color: '#1D7A4F' },
});
