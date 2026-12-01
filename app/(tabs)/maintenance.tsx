import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { getMyReminders, completeReminder, cancelReminder } from '../../src/lib/maintenance';
import type { MaintenanceReminder } from '../../src/types/home';

function getDaysLabel(dueDate: string | null): { label: string; urgent: boolean } {
  if (!dueDate) return { label: 'Sans échéance', urgent: false };
  const diff = Math.ceil((new Date(dueDate).getTime() - Date.now()) / 86400000);
  if (diff < 0) return { label: `En retard de ${Math.abs(diff)} j`, urgent: true };
  if (diff === 0) return { label: "Aujourd'hui", urgent: true };
  if (diff <= 7) return { label: `Dans ${diff} j`, urgent: true };
  return { label: `Dans ${diff} j`, urgent: false };
}

export default function MaintenanceScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [reminders, setReminders] = useState<MaintenanceReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadReminders = useCallback(async () => {
    if (!user) return;
    const { data } = await getMyReminders({ status: 'pending' });
    setReminders(data ?? []);
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useFocusEffect(useCallback(() => { loadReminders(); }, [loadReminders]));

  const markDone = async (id: string) => {
    await completeReminder(id);
    await loadReminders();
  };

  const cancel = async (id: string) => {
    await cancelReminder(id);
    await loadReminders();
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
        <Text style={styles.title}>Maintenance préventive</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push('/reminder-form' as never)}
          accessibilityLabel="Créer un rappel"
        >
          <Text style={styles.addBtnText}>+ Rappel</Text>
        </TouchableOpacity>
      </View>

      {reminders.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Aucun entretien en attente</Text>
          <Text style={styles.emptyText}>
            Créez des rappels d'entretien pour vos équipements et véhicules.
          </Text>
        </View>
      ) : (
        <FlatList
          data={reminders}
          keyExtractor={(r) => r.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadReminders(); }} />}
          renderItem={({ item }) => {
            const { label, urgent } = getDaysLabel(item.due_date);
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={[styles.urgencyBadge, { backgroundColor: urgent ? '#FEF0E8' : '#F0EDE8' }]}>
                    <Text style={[styles.urgencyText, { color: urgent ? '#C8511B' : '#9B9188' }]}>{label}</Text>
                  </View>
                  {item.source === 'artisan' && (
                    <View style={styles.sourceBadge}>
                      <Text style={styles.sourceText}>Recommandé</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.reminderTitle}>{item.title}</Text>
                {item.description ? <Text style={styles.reminderDesc}>{item.description}</Text> : null}
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={styles.doneBtn}
                    onPress={() => markDone(item.id)}
                    accessibilityLabel="Marquer comme fait"
                  >
                    <Text style={styles.doneBtnText}>✓ Fait</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => cancel(item.id)}
                    accessibilityLabel="Annuler ce rappel"
                  >
                    <Text style={styles.cancelBtnText}>Annuler</Text>
                  </TouchableOpacity>
                </View>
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
  title: { fontSize: 20, fontWeight: '700', color: '#1A1714' },
  addBtn: { backgroundColor: '#C8511B', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnText: { color: '#FFF', fontWeight: '600', fontSize: 14 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1A1714', marginBottom: 8, textAlign: 'center' },
  emptyText: { fontSize: 14, color: '#5A534C', textAlign: 'center', lineHeight: 20 },
  card: { backgroundColor: '#FFF', borderRadius: 10, padding: 14, marginBottom: 10, elevation: 1, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3 },
  cardTop: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  urgencyBadge: { borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  urgencyText: { fontSize: 11, fontWeight: '600' },
  sourceBadge: { backgroundColor: '#E8F1FC', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 },
  sourceText: { fontSize: 11, color: '#1A5FA8', fontWeight: '600' },
  reminderTitle: { fontSize: 15, fontWeight: '700', color: '#1A1714', marginBottom: 2 },
  reminderDesc: { fontSize: 13, color: '#5A534C', lineHeight: 18, marginBottom: 8 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  doneBtn: { backgroundColor: '#1D7A4F', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  doneBtnText: { color: '#FFF', fontWeight: '600', fontSize: 13 },
  cancelBtn: { borderWidth: 1, borderColor: '#E3DDD6', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  cancelBtnText: { color: '#5A534C', fontWeight: '500', fontSize: 13 },
});
