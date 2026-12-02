import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert,
} from 'react-native';
import { useAuth } from '../../src/hooks/useAuth';
import { supabase } from '../../src/lib/supabase';
import type { CommercialPlan } from '../../src/types/billing';

const PLAN_COLORS: Record<string, string> = {
  artisan_starter: '#78716C',
  artisan_pro: '#1D7A4F',
  artisan_business: '#1A5FA8',
  artisan_elite: '#7C3AED',
  business_essential: '#D97706',
  business_pro: '#C8511B',
  business_corporate: '#7C3AED',
  business_enterprise: '#1A1714',
};

function formatPrice(xof: number): string {
  if (xof === 0) return 'Gratuit';
  return `${xof.toLocaleString('fr-FR')} FCFA/mois`;
}

export default function PlansScreen() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<CommercialPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'artisan' | 'business'>('artisan');

  useEffect(() => {
    if (!user) return;
    supabase
      .from('commercial_plans')
      .select('*')
      .eq('status', 'active')
      .order('sort_order')
      .then(({ data }) => {
        setPlans((data as CommercialPlan[]) ?? []);
        setLoading(false);
      });
  }, [user]);

  if (!user) return null;

  const filtered = plans.filter(p => p.target_type === tab);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Offres MEETISAN</Text>
        <Text style={styles.subtitle}>Choisissez le plan adapté à votre activité</Text>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'artisan' && styles.tabActive]}
          onPress={() => setTab('artisan')}
          accessibilityLabel="Offres artisans"
        >
          <Text style={[styles.tabText, tab === 'artisan' && styles.tabTextActive]}>Artisans</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'business' && styles.tabActive]}
          onPress={() => setTab('business')}
          accessibilityLabel="Offres entreprises"
        >
          <Text style={[styles.tabText, tab === 'business' && styles.tabTextActive]}>Entreprises</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#C8511B" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {filtered.map((plan) => {
            const color = PLAN_COLORS[plan.code] ?? '#C8511B';
            const features = plan.features as Record<string, boolean>;
            const featureList = Object.entries(features)
              .filter(([, v]) => v)
              .map(([k]) => k.replace(/_/g, ' '));

            return (
              <View key={plan.id} style={[styles.card, { borderTopColor: color, borderTopWidth: 3 }]}>
                <View style={styles.cardHeader}>
                  <Text style={[styles.planName, { color }]}>{plan.name}</Text>
                  {plan.is_free && (
                    <View style={[styles.badge, { backgroundColor: color + '20' }]}>
                      <Text style={[styles.badgeText, { color }]}>Gratuit</Text>
                    </View>
                  )}
                </View>

                <Text style={styles.price}>{formatPrice(plan.price_monthly_xof)}</Text>
                {plan.price_annual_xof != null && plan.price_annual_xof > 0 && (
                  <Text style={styles.annualPrice}>
                    ou {plan.price_annual_xof.toLocaleString('fr-FR')} FCFA/an
                  </Text>
                )}
                {plan.trial_days > 0 && (
                  <Text style={styles.trial}>{plan.trial_days} jours d'essai gratuit</Text>
                )}

                {plan.description != null && (
                  <Text style={styles.description}>{plan.description}</Text>
                )}

                <View style={styles.features}>
                  {featureList.slice(0, 6).map((f) => (
                    <View key={f} style={styles.featureRow}>
                      <Text style={[styles.featureCheck, { color }]}>✓</Text>
                      <Text style={styles.featureText}>{f}</Text>
                    </View>
                  ))}
                </View>

                {plan.conditions != null && (
                  <Text style={styles.conditions}>{plan.conditions}</Text>
                )}

                <TouchableOpacity
                  style={[styles.ctaBtn, { backgroundColor: plan.is_free ? '#F0EDE8' : color }]}
                  onPress={() => Alert.alert(
                    plan.is_free ? 'Plan actuel' : 'Souscrire à ' + plan.name,
                    plan.is_free
                      ? 'Vous utilisez déjà ce plan gratuit.'
                      : 'La souscription sera disponible après configuration du système de paiement.',
                    [{ text: 'OK' }]
                  )}
                  accessibilityLabel={plan.is_free ? 'Plan gratuit actuel' : 'Souscrire à ' + plan.name}
                >
                  <Text style={[styles.ctaText, plan.is_free && { color: '#5A534C' }]}>
                    {plan.is_free ? 'Plan actuel' : 'Souscrire'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}

          <Text style={styles.disclaimer}>
            Tarifs indicatifs en FCFA (XOF), hors taxes. Les offres Enterprise sont sur devis.
            Paiements disponibles après activation du système de facturation.
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F6F3' },
  header: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '700', color: '#1A1714' },
  subtitle: { fontSize: 14, color: '#5A534C', marginTop: 4 },
  tabs: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, backgroundColor: '#E8E4DF', borderRadius: 10, padding: 2 },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  tabActive: { backgroundColor: '#FFF', shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 1 }, shadowRadius: 2, elevation: 1 },
  tabText: { fontSize: 14, fontWeight: '600', color: '#9B9188' },
  tabTextActive: { color: '#1A1714' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { paddingHorizontal: 16, paddingBottom: 32 },
  card: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 14, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  planName: { fontSize: 18, fontWeight: '800' },
  badge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  price: { fontSize: 20, fontWeight: '700', color: '#1A1714' },
  annualPrice: { fontSize: 12, color: '#5A534C', marginTop: 2 },
  trial: { fontSize: 12, color: '#1D7A4F', fontWeight: '600', marginTop: 2 },
  description: { fontSize: 13, color: '#5A534C', marginTop: 8, lineHeight: 18 },
  features: { marginTop: 12, gap: 6 },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  featureCheck: { fontSize: 13, fontWeight: '700', marginTop: 1 },
  featureText: { fontSize: 13, color: '#3D3730', flex: 1, textTransform: 'capitalize' },
  conditions: { fontSize: 11, color: '#9B9188', marginTop: 8, fontStyle: 'italic' },
  ctaBtn: { marginTop: 14, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  ctaText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  disclaimer: { fontSize: 11, color: '#9B9188', textAlign: 'center', marginTop: 8, lineHeight: 16 },
});
