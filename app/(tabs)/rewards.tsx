import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { getLoyaltyDashboard, ensureLoyaltyAccount, getTierProgress, TIER_COLORS } from '../../src/lib/loyalty';
import type { LoyaltyDashboard } from '../../src/types/loyalty';
import { Colors, Radius, Shadow, Spacing, Typography } from '../../src/design/tokens';
import { Badge, EmptyState, ProgressBar } from '../../src/components/ui';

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
        <EmptyState icon="⏳" title="Chargement..." variant="compact" />
      </View>
    );
  }

  if (!dashboard?.has_account) {
    return (
      <View style={styles.center}>
        <EmptyState icon="🎁" title="Programme de fidélité" description="Votre compte est en cours de création." />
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
          <Badge
            label={dashboard.tier?.label ?? 'Classic'}
            variant={
              dashboard.tier?.code === 'elite' ? 'elite'
              : dashboard.tier?.code === 'gold' ? 'gold'
              : dashboard.tier?.code === 'silver' ? 'silver'
              : 'neutral'
            }
            size="md"
          />
        </View>

        {dashboard.points_pending ? (
          <Text style={styles.pendingText}>{dashboard.points_pending} pts en attente</Text>
        ) : null}

        {/* Barre de progression — composant design system M013 */}
        {dashboard.next_tier ? (
          <View style={styles.progressSection}>
            <ProgressBar
              progress={progress}
              label={`${(dashboard.points_to_next ?? 0).toLocaleString()} pts pour ${dashboard.next_tier.label}`}
              showPercent
              color={tierColor}
            />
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
  container: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: Spacing[4], paddingTop: Spacing[4] },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: Spacing[6] },
  balanceCard: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: Spacing[5], marginBottom: Spacing[4], borderTopWidth: 4, ...Shadow.md },
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing[2] },
  balanceLabel: { fontSize: Typography.size.xs, color: Colors.textTertiary, fontWeight: Typography.weight.medium, textTransform: 'uppercase', letterSpacing: 0.5 },
  balancePoints: { fontSize: 32, fontWeight: Typography.weight.extrabold, color: Colors.textPrimary, marginTop: 2 },
  pendingText: { fontSize: Typography.size.xs, color: Colors.accentDark, marginBottom: Spacing[2] },
  progressSection: { marginTop: Spacing[3] },
  progressLabel: { fontSize: Typography.size.xs, color: Colors.textSecondary, marginBottom: Spacing[1] },
  section: { marginBottom: Spacing[5] },
  sectionTitle: { fontSize: Typography.size.xs, fontWeight: Typography.weight.bold, color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: Spacing[2] },
  referralCard: { backgroundColor: Colors.surface, borderRadius: Radius.md, padding: Spacing[4], alignItems: 'center', ...Shadow.sm },
  referralCode: { fontSize: 28, fontWeight: Typography.weight.extrabold, color: Colors.primary, letterSpacing: 2, marginBottom: Spacing[2] },
  referralHint: { fontSize: Typography.size.xs, color: Colors.textSecondary, textAlign: 'center', lineHeight: 18 },
  txRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Spacing[2], borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  txInfo: { flex: 1, marginRight: Spacing[2] },
  txDesc: { fontSize: Typography.size.md, color: Colors.textPrimary, fontWeight: Typography.weight.medium },
  txDate: { fontSize: Typography.size.xs, color: Colors.textTertiary, marginTop: 2 },
  txPoints: { fontSize: Typography.size.lg, fontWeight: Typography.weight.bold },
  infoCard: { backgroundColor: Colors.accentSubtle, borderRadius: Radius.md, padding: Spacing[3] },
  infoText: { fontSize: Typography.size.base, color: Colors.accentDark, lineHeight: 18 },
  emptyText: { fontSize: Typography.size.base, color: Colors.textSecondary, textAlign: 'center' },
});
