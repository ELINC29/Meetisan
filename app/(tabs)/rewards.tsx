import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { getLoyaltyDashboard, ensureLoyaltyAccount, getTierProgress, TIER_COLORS } from '../../src/lib/loyalty';
import type { LoyaltyDashboard } from '../../src/types/loyalty';

export default function RewardsScreen() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<LoyaltyDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    // Créer le compte si nécessaire
    await ensureLoyaltyAccount();
    const { data } = await getLoyaltyDashboard();
    setDashboard(data);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadDashboard(); }, [loadDashboard]));

  if (!user) return null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#C8511B" />
      </View>
    );
  }

  if (!dashboard?.has_account) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Programme de fidélité</Text>
        <Text style={styles.emptyText}>Votre compte est en cours de création.</Text>
      </View>
    );
  }

  const tierColor = TIER_COLORS[dashboard.tier?.code ?? 'classic'] ?? '#78716C';
  const progress = dashboard.tier && dashboard.next_tier
    ? getTierProgress(
        dashboard.points_lifetime ?? 0,
        dashboard.tier.min_points,
        dashboard.next_tier.min_points
      )
    : 100;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDashboard(); }} />}
    >
      {/* Carte solde */}
      <View style={[styles.balanceCard, { borderTopColor: tierColor }]}>
        <View style={styles.balanceRow}>
          <View>
            <Text style={styles.balanceLabel}>Solde disponible</Text>
            <Text style={styles.balancePoints}>{(dashboard.points_balance ?? 0).toLocaleString()} pts</Text>
          </View>
          <View style={[styles.tierBadge, { backgroundColor: tierColor + '20', borderColor: tierColor }]}>
            <Text style={[styles.tierBadgeText, { color: tierColor }]}>{dashboard.tier?.label}</Text>
          </View>
        </View>

        {dashboard.points_pending ? (
          <Text style={styles.pendingText}>{dashboard.points_pending} pts en attente</Text>
        ) : null}

        {/* Barre de progression */}
        {dashboard.next_tier ? (
          <View style={styles.progressSection}>
            <Text style={styles.progressLabel}>
              {(dashboard.points_to_next ?? 0).toLocaleString()} pts pour atteindre {dashboard.next_tier.label}
            </Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: tierColor }]} />
            </View>
          </View>
        ) : (
          <Text style={[styles.progressLabel, { color: tierColor }]}>Niveau maximum atteint ✦</Text>
        )}
      </View>

      {/* Code parrainage */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Code de parrainage</Text>
        <View style={styles.referralCard}>
          <Text style={styles.referralCode}>{dashboard.referral_code}</Text>
          <Text style={styles.referralHint}>Partagez ce code — 200 pts après la 1ère intervention de votre filleul</Text>
        </View>
      </View>

      {/* Dernières transactions */}
      {(dashboard.recent_transactions?.length ?? 0) > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Historique récent</Text>
          {dashboard.recent_transactions!.map((tx) => (
            <View key={tx.id} style={styles.txRow}>
              <View style={styles.txInfo}>
                <Text style={styles.txDesc}>{tx.description ?? tx.transaction_type}</Text>
                <Text style={styles.txDate}>{new Date(tx.created_at).toLocaleDateString('fr-FR')}</Text>
              </View>
              <Text style={[styles.txPoints, { color: tx.points > 0 ? '#1D7A4F' : '#B91C1C' }]}>
                {tx.points > 0 ? '+' : ''}{tx.points} pts
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Historique</Text>
          <Text style={styles.emptyText}>Aucune transaction pour l'instant.</Text>
        </View>
      )}

      {/* Récompenses — catalogue désactivé jusqu'à M012 */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Récompenses</Text>
        <View style={styles.infoCard}>
          <Text style={styles.infoText}>
            Le catalogue de récompenses sera disponible prochainement.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F6F3', paddingHorizontal: 16, paddingTop: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  balanceCard: { backgroundColor: '#FFF', borderRadius: 12, padding: 20, marginBottom: 16, borderTopWidth: 4, elevation: 2, shadowColor: '#000', shadowOpacity: 0.07, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4 },
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  balanceLabel: { fontSize: 12, color: '#9B9188', fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.5 },
  balancePoints: { fontSize: 32, fontWeight: '800', color: '#1A1714', marginTop: 2 },
  tierBadge: { borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
  tierBadgeText: { fontSize: 13, fontWeight: '700' },
  pendingText: { fontSize: 12, color: '#9B6B0A', marginBottom: 8 },
  progressSection: { marginTop: 12 },
  progressLabel: { fontSize: 12, color: '#5A534C', marginBottom: 6 },
  progressTrack: { height: 6, backgroundColor: '#F0EDE8', borderRadius: 99, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: '#9B9188', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10 },
  referralCard: { backgroundColor: '#FFF', borderRadius: 10, padding: 16, alignItems: 'center', elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  referralCode: { fontSize: 28, fontWeight: '800', color: '#C8511B', letterSpacing: 2, marginBottom: 8 },
  referralHint: { fontSize: 12, color: '#5A534C', textAlign: 'center', lineHeight: 18 },
  txRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0EDE8' },
  txInfo: { flex: 1, marginRight: 8 },
  txDesc: { fontSize: 14, color: '#1A1714', fontWeight: '500' },
  txDate: { fontSize: 12, color: '#9B9188', marginTop: 2 },
  txPoints: { fontSize: 15, fontWeight: '700' },
  infoCard: { backgroundColor: '#FEF3DC', borderRadius: 10, padding: 14 },
  infoText: { fontSize: 13, color: '#9B6B0A', lineHeight: 18 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1A1714', marginBottom: 8, textAlign: 'center' },
  emptyText: { fontSize: 13, color: '#5A534C', textAlign: 'center' },
});
