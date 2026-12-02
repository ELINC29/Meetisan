import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator, Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { supabase } from '../../src/lib/supabase';
import type { Organization, OrgMember, OrgRole } from '../../src/types/loyalty';

interface OrgWithRole extends Organization {
  my_role: OrgRole;
  member_count: number;
}

const ORG_TYPE_LABELS: Record<string, string> = {
  property_manager: 'Gestionnaire immobilier',
  enterprise: 'Entreprise',
  association: 'Association',
  other: 'Autre',
};

const ROLE_LABELS: Record<OrgRole, string> = {
  owner: 'Propriétaire',
  admin: 'Admin',
  manager: 'Manager',
  member: 'Membre',
};

export default function BusinessScreen() {
  const { user } = useAuth();
  const [orgs, setOrgs] = useState<OrgWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadOrgs = useCallback(async () => {
    if (!user) return;

    const { data: memberships, error } = await supabase
      .from('org_members')
      .select('role, organizations(*)')
      .eq('user_id', user.id)
      .eq('is_active', true);

    if (error || !memberships) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const result: OrgWithRole[] = [];
    for (const m of memberships) {
      const org = m.organizations as unknown as Organization;
      if (!org) continue;

      const { count } = await supabase
        .from('org_members')
        .select('*', { count: 'exact', head: true })
        .eq('org_id', org.id)
        .eq('is_active', true);

      result.push({ ...org, my_role: m.role as OrgRole, member_count: count ?? 0 });
    }

    setOrgs(result);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadOrgs(); }, [loadOrgs]));

  const handleLeave = (org: OrgWithRole) => {
    if (org.my_role === 'owner') {
      Alert.alert('Impossible', "Vous êtes propriétaire de cette organisation. Transférez d'abord la propriété.");
      return;
    }
    Alert.alert(
      "Quitter l'organisation",
      `Vous allez quitter « ${org.name} ». Continuer ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Quitter',
          style: 'destructive',
          onPress: async () => {
            await supabase
              .from('org_members')
              .update({ is_active: false })
              .eq('org_id', org.id)
              .eq('user_id', user!.id);
            await loadOrgs();
          },
        },
      ]
    );
  };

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
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadOrgs(); }} />}
    >
      <Text style={styles.title}>MEETISAN Business</Text>
      <Text style={styles.subtitle}>Vos organisations</Text>

      {orgs.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Aucune organisation</Text>
          <Text style={styles.emptyText}>
            Rejoignez ou créez une organisation pour gérer vos biens et interventions en équipe.
          </Text>
        </View>
      ) : (
        orgs.map((org) => (
          <View key={org.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.orgTypeTag}>
                <Text style={styles.orgTypeText}>{ORG_TYPE_LABELS[org.org_type] ?? org.org_type}</Text>
              </View>
              <View style={[styles.roleTag, org.my_role === 'owner' && styles.roleTagOwner]}>
                <Text style={[styles.roleText, org.my_role === 'owner' && styles.roleTextOwner]}>
                  {ROLE_LABELS[org.my_role]}
                </Text>
              </View>
            </View>
            <Text style={styles.orgName}>{org.name}</Text>
            {org.city ? (
              <Text style={styles.orgDesc}>{org.city}</Text>
            ) : null}
            <View style={styles.cardFooter}>
              <Text style={styles.memberCount}>{org.member_count} membre{org.member_count > 1 ? 's' : ''}</Text>
              {org.my_role !== 'owner' && (
                <TouchableOpacity onPress={() => handleLeave(org)}>
                  <Text style={styles.leaveText}>Quitter</Text>
                </TouchableOpacity>
              )}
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
  title: { fontSize: 22, fontWeight: '700', color: '#1A1714', marginBottom: 2 },
  subtitle: { fontSize: 14, color: '#9B9188', marginBottom: 20 },
  empty: { paddingVertical: 40, alignItems: 'center', paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1A1714', marginBottom: 8, textAlign: 'center' },
  emptyText: { fontSize: 14, color: '#5A534C', textAlign: 'center', lineHeight: 20 },
  card: { backgroundColor: '#FFF', borderRadius: 10, padding: 16, marginBottom: 10, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  cardHeader: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  orgTypeTag: { backgroundColor: '#F0EDE8', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  orgTypeText: { fontSize: 11, color: '#5A534C', fontWeight: '600' },
  roleTag: { backgroundColor: '#E8F4FD', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  roleTagOwner: { backgroundColor: '#FEF0E8' },
  roleText: { fontSize: 11, color: '#1A5FA8', fontWeight: '600' },
  roleTextOwner: { color: '#C8511B' },
  orgName: { fontSize: 16, fontWeight: '700', color: '#1A1714', marginBottom: 4 },
  orgDesc: { fontSize: 13, color: '#5A534C', lineHeight: 18, marginBottom: 10 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F0EDE8' },
  memberCount: { fontSize: 12, color: '#9B9188' },
  leaveText: { fontSize: 13, color: '#E03E2D', fontWeight: '600' },
});
