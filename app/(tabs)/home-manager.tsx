import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, Alert, ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { getMyHomes, archiveHome } from '../../src/lib/homes';
import type { Home } from '../../src/types/home';

export default function HomeManagerScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [homes, setHomes] = useState<Home[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHomes = useCallback(async () => {
    if (!user) return;
    const { data } = await getMyHomes();
    setHomes(data ?? []);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadHomes(); }, [loadHomes]));

  const handleArchive = (home: Home) => {
    Alert.alert(
      'Archiver ce logement',
      `« ${home.name} » sera archivé. Continuer ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Archiver',
          style: 'destructive',
          onPress: async () => {
            await archiveHome(home.id);
            await loadHomes();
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mes logements</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push('/home-form' as never)}
          accessibilityLabel="Ajouter un logement"
        >
          <Text style={styles.addBtnText}>+ Ajouter</Text>
        </TouchableOpacity>
      </View>

      {homes.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Aucun logement enregistré</Text>
          <Text style={styles.emptyText}>
            Ajoutez votre domicile pour gérer vos équipements et interventions.
          </Text>
        </View>
      ) : (
        <FlatList
          data={homes}
          keyExtractor={(h) => h.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadHomes(); }} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push(`/home-detail?id=${item.id}` as never)}
            >
              <View style={styles.cardRow}>
                <View style={styles.cardInfo}>
                  {item.is_primary && (
                    <View style={styles.primaryBadge}>
                      <Text style={styles.primaryBadgeText}>Principal</Text>
                    </View>
                  )}
                  <Text style={styles.homeName}>{item.name}</Text>
                  {item.city ? (
                    <Text style={styles.homeCity}>{item.city}{item.district ? ` · ${item.district}` : ''}</Text>
                  ) : null}
                  <Text style={styles.homeType}>{item.home_type}</Text>
                </View>
                <TouchableOpacity
                  style={styles.archiveBtn}
                  onPress={() => handleArchive(item)}
                  accessibilityLabel={`Archiver ${item.name}`}
                >
                  <Text style={styles.archiveBtnText}>···</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          )}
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
  card: { backgroundColor: '#FFF', borderRadius: 10, padding: 16, marginBottom: 10, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardInfo: { flex: 1 },
  primaryBadge: { backgroundColor: '#FEF0E8', borderRadius: 20, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, marginBottom: 4 },
  primaryBadgeText: { fontSize: 11, color: '#C8511B', fontWeight: '600' },
  homeName: { fontSize: 16, fontWeight: '700', color: '#1A1714', marginBottom: 2 },
  homeCity: { fontSize: 13, color: '#5A534C' },
  homeType: { fontSize: 12, color: '#9B9188', marginTop: 2, textTransform: 'capitalize' },
  archiveBtn: { padding: 8 },
  archiveBtnText: { fontSize: 20, color: '#9B9188' },
});
