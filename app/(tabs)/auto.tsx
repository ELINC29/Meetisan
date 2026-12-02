import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, Alert, ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { getMyVehicles, archiveVehicle } from '../../src/lib/vehicles';
import type { Vehicle } from '../../src/types/vehicle';

const FUEL_LABELS: Record<string, string> = {
  petrol: 'Essence', diesel: 'Diesel', electric: 'Électrique',
  hybrid: 'Hybride', other: 'Autre',
};

export default function AutoScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadVehicles = useCallback(async () => {
    if (!user) return;
    const { data } = await getMyVehicles();
    setVehicles(data ?? []);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadVehicles(); }, [loadVehicles]));

  const handleArchive = (v: Vehicle) => {
    Alert.alert(
      'Archiver ce véhicule',
      `« ${v.brand} ${v.model} » sera archivé. Continuer ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Archiver',
          style: 'destructive',
          onPress: async () => { await archiveVehicle(v.id); await loadVehicles(); },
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
        <Text style={styles.title}>MEETISAN Auto</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push('/vehicle-form' as never)}
          accessibilityLabel="Ajouter un véhicule"
        >
          <Text style={styles.addBtnText}>+ Ajouter</Text>
        </TouchableOpacity>
      </View>

      {vehicles.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Aucun véhicule enregistré</Text>
          <Text style={styles.emptyText}>
            Ajoutez votre véhicule pour suivre l'entretien, les dépenses et les rappels.
          </Text>
        </View>
      ) : (
        <FlatList
          data={vehicles}
          keyExtractor={(v) => v.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadVehicles(); }} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push(`/vehicle-detail?id=${item.id}` as never)}
            >
              <View style={styles.cardRow}>
                <View style={styles.cardInfo}>
                  {item.is_primary && (
                    <View style={styles.primaryBadge}>
                      <Text style={styles.primaryBadgeText}>Principal</Text>
                    </View>
                  )}
                  <Text style={styles.vehicleTitle}>{item.brand} {item.model}</Text>
                  <Text style={styles.vehicleMeta}>
                    {[item.year, item.fuel_type ? FUEL_LABELS[item.fuel_type] : null, item.plate]
                      .filter(Boolean).join(' · ')}
                  </Text>
                  {item.mileage_km ? (
                    <Text style={styles.mileage}>{item.mileage_km.toLocaleString()} km</Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  style={styles.archiveBtn}
                  onPress={() => handleArchive(item)}
                  accessibilityLabel={`Archiver ${item.brand} ${item.model}`}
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
  vehicleTitle: { fontSize: 16, fontWeight: '700', color: '#1A1714', marginBottom: 2 },
  vehicleMeta: { fontSize: 13, color: '#5A534C' },
  mileage: { fontSize: 12, color: '#9B9188', marginTop: 2 },
  archiveBtn: { padding: 8 },
  archiveBtnText: { fontSize: 20, color: '#9B9188' },
});
