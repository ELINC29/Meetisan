import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator, Alert, Linking,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { supabase } from '../../src/lib/supabase';
import type { Subscription, Payment, Order } from '../../src/types/billing';

const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  trialing: 'Essai gratuit',
  active: 'Actif',
  past_due: 'Paiement en retard',
  grace_period: 'Période de grâce',
  expired: 'Expiré',
  cancelled: 'Résilié',
  suspended: 'Suspendu',
};

const STATUS_COLORS: Record<string, string> = {
  pending: '#D97706',
  trialing: '#1A5FA8',
  active: '#1D7A4F',
  past_due: '#C8511B',
  grace_period: '#D97706',
  expired: '#9B9188',
  cancelled: '#9B9188',
  suspended: '#C8511B',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  initiated: 'Initié',
  pending: 'En attente',
  succeeded: 'Confirmé',
  failed: 'Échoué',
  expired: 'Expiré',
  cancelled: 'Annulé',
  refunded: 'Remboursé',
  partially_refunded: 'Remb. partiel',
};

type SubscriptionWithPlan = Subscription & { plan: { name: string; code: string; price_monthly_xof: number } };
type OrderWithPayments = Order & { payments: Payment[] };

export default function SubscriptionScreen() {
  const { user } = useAuth();
  const [sub, setSub] = useState<SubscriptionWithPlan | null>(null);
  const [orders, setOrders] = useState<OrderWithPayments[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'overview' | 'transactions'>('overview');

  const load = useCallback(async () => {
    if (!user) return;
    const [subRes, ordersRes] = await Promise.all([
      supabase
        .from('subscriptions')
        .select('*, plan:commercial_plans(name, code, price_monthly_xof)')
        .eq('user_id', user.id)
        .in('status', ['trialing', 'active', 'past_due', 'grace_period', 'expired', 'cancelled'])
        .order('created_at', { ascending: false })
        .limit(1)
        .single(),
      supabase
        .from('orders')
        .select('*, payments(*)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);
    setSub((subRes.data as SubscriptionWithPlan | null) ?? null);
    setOrders((ordersRes.data as OrderWithPayments[]) ?? []);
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

  const statusColor = sub ? STATUS_COLORS[sub.status] ?? '#9B9188' : '#9B9188';

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Mon abonnement</Text>
      </View>

      {/* Plan actif */}
      <View style={styles.planCard}>
        {sub ? (
          <>
            <View style={styles.planRow}>
              <Text style={styles.planName}>{sub.plan.name}</Text>
              <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
                <Text style={[styles.statusText, { color: statusColor }]}>
                  {STATUS_LABELS[sub.status] ?? sub.status}
                </Text>
              </View>
            </View>
            <Text style={styles.planPrice}>
              {sub.plan.price_monthly_xof > 0
                ? `${sub.plan.price_monthly_xof.toLocaleString('fr-FR')} FCFA/${sub.billing_period === 'annual' ? 'an' : 'mois'}`
                : 'Gratuit'}
            </Text>
            {sub.trial_end && new Date(sub.trial_end) > new Date() && (
              <Text style={styles.trialNote}>
                Essai jusqu'au {new Date(sub.trial_end).toLocaleDateString('fr-FR')}
              </Text>
            )}
            <Text style={styles.periodNote}>
              Période en cours : du {new Date(sub.current_period_start).toLocaleDateString('fr-FR')} au {new Date(sub.current_period_end).toLocaleDateString('fr-FR')}
            </Text>
          </>
        ) : (
          <View>
            <Text style={styles.planName}>Plan STARTER (Gratuit)</Text>
            <Text style={styles.noSubText}>Aucun abonnement actif. Découvrez nos offres pour débloquer plus de fonctionnalités.</Text>
          </View>
        )}
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['overview', 'transactions'] as const).map(t => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'overview' ? 'Aperçu' : 'Transactions'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'overview' && (
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => Alert.alert('Renouvellement', 'Disponible après activation du système de paiement.', [{ text: 'OK' }])}
            accessibilityLabel="Renouveler l'abonnement"
          >
            <Text style={styles.actionText}>↻ Renouveler</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => Alert.alert('Changer de plan', 'Disponible après activation du système de paiement.', [{ text: 'OK' }])}
            accessibilityLabel="Changer de plan"
          >
            <Text style={styles.actionText}>⇅ Changer de plan</Text>
          </TouchableOpacity>
          {sub && sub.status === 'active' && (
            <TouchableOpacity
              style={[styles.actionBtn, styles.dangerBtn]}
              onPress={() => Alert.alert(
                'Résilier',
                'La résiliation prend effet à la fin de la période en cours. Confirmer ?',
                [
                  { text: 'Annuler', style: 'cancel' },
                  { text: 'Résilier', style: 'destructive', onPress: () => Alert.alert('Info', 'Contactez le support pour finaliser la résiliation.') },
                ]
              )}
              accessibilityLabel="Résilier l'abonnement"
            >
              <Text style={[styles.actionText, { color: '#C8511B' }]}>✕ Résilier</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => Linking.openURL('mailto:support@meetisan.ci').catch(() => {})}
            accessibilityLabel="Contacter l'assistance"
          >
            <Text style={styles.actionText}>✉ Contacter l'assistance</Text>
          </TouchableOpacity>
        </View>
      )}

      {tab === 'transactions' && (
        <View style={styles.section}>
          {orders.length === 0 ? (
            <Text style={styles.emptyText}>Aucune transaction.</Text>
          ) : (
            orders.map((order) => (
              <View key={order.id} style={styles.orderCard}>
                <View style={styles.orderRow}>
                  <Text style={styles.orderRef}>{order.reference}</Text>
                  <Text style={styles.orderAmount}>{order.total_xof.toLocaleString('fr-FR')} FCFA</Text>
                </View>
                <Text style={styles.orderDate}>{new Date(order.created_at).toLocaleDateString('fr-FR')}</Text>
                {order.payments?.map((p) => (
                  <View key={p.id} style={styles.paymentRow}>
                    <Text style={styles.paymentProvider}>{p.provider}</Text>
                    <Text style={[styles.paymentStatus, { color: p.status === 'succeeded' ? '#1D7A4F' : p.status === 'failed' ? '#C8511B' : '#D97706' }]}>
                      {PAYMENT_STATUS_LABELS[p.status] ?? p.status}
                    </Text>
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
      )}

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F6F3' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '700', color: '#1A1714' },
  planCard: { margin: 16, backgroundColor: '#FFF', borderRadius: 12, padding: 16, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  planRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  planName: { fontSize: 18, fontWeight: '800', color: '#1A1714' },
  statusBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  statusText: { fontSize: 12, fontWeight: '700' },
  planPrice: { fontSize: 16, fontWeight: '600', color: '#3D3730' },
  trialNote: { fontSize: 12, color: '#1A5FA8', marginTop: 4 },
  periodNote: { fontSize: 12, color: '#9B9188', marginTop: 4 },
  noSubText: { fontSize: 13, color: '#5A534C', marginTop: 8, lineHeight: 18 },
  tabs: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, backgroundColor: '#E8E4DF', borderRadius: 10, padding: 2 },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: '#FFF', elevation: 1 },
  tabText: { fontSize: 14, fontWeight: '600', color: '#9B9188' },
  tabTextActive: { color: '#1A1714' },
  section: { paddingHorizontal: 16, gap: 10 },
  actionBtn: { backgroundColor: '#FFF', borderRadius: 10, padding: 14, elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2 },
  dangerBtn: { borderWidth: 1, borderColor: '#FEE2D5' },
  actionText: { fontSize: 15, fontWeight: '600', color: '#1A1714' },
  emptyText: { textAlign: 'center', color: '#9B9188', fontSize: 14, marginTop: 24 },
  orderCard: { backgroundColor: '#FFF', borderRadius: 10, padding: 12, marginBottom: 8, elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2 },
  orderRow: { flexDirection: 'row', justifyContent: 'space-between' },
  orderRef: { fontSize: 13, fontWeight: '600', color: '#1A1714' },
  orderAmount: { fontSize: 13, fontWeight: '700', color: '#1A1714' },
  orderDate: { fontSize: 12, color: '#9B9188', marginTop: 2 },
  paymentRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  paymentProvider: { fontSize: 12, color: '#5A534C', textTransform: 'capitalize' },
  paymentStatus: { fontSize: 12, fontWeight: '600' },
});
