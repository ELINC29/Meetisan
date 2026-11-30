import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import { getArtisanReviewsDashboard, respondToReview } from "../../src/lib/reviews";
import type { ArtisanReviewsDashboard, ArtisanBadge, CriteriaAvg } from "../../src/types/reviews";
import { CRITERION_LABELS } from "../../src/types/reviews";

export default function MyReviewsScreen() {
  const { user } = useAuth();
  const router   = useRouter();

  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData]             = useState<ArtisanReviewsDashboard | null>(null);

  // Modal réponse
  const [respondModal, setRespondModal] = useState(false);
  const [respondReviewId, setRespondReviewId] = useState<string | null>(null);
  const [respondText, setRespondText] = useState('');
  const [respondLoading, setRespondLoading] = useState(false);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    const result = await getArtisanReviewsDashboard();
    setData(result);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { if (user) load(); }, [user]);

  const openRespondModal = (reviewId: string, existing?: string) => {
    setRespondReviewId(reviewId);
    setRespondText(existing ?? '');
    setRespondModal(true);
  };

  const handleRespond = async () => {
    if (!respondReviewId) return;
    if (respondText.trim().length < 10) {
      Alert.alert('Réponse trop courte', 'Votre réponse doit faire au moins 10 caractères.');
      return;
    }
    setRespondLoading(true);
    const result = await respondToReview(respondReviewId, respondText.trim());
    setRespondLoading(false);
    if (result.success) {
      setRespondModal(false);
      load(true);
    } else {
      Alert.alert('Erreur', result.reason ?? 'Impossible d\'enregistrer la réponse.');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#f97316" />
      </SafeAreaView>
    );
  }

  if (!data) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errorText}>Impossible de charger vos avis.</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
          <Text style={styles.retryBtnText}>Réessayer</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(true); }}
            tintColor="#f97316"
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backArrow}>
            <Text style={styles.backArrowText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Mes avis & réputation</Text>
        </View>

        {/* Métriques principales */}
        <View style={styles.metricsGrid}>
          <MetricCard
            label="Note moyenne"
            value={data.rating_avg !== null ? data.rating_avg.toFixed(2) : '—'}
            icon="⭐"
            color="#f59e0b"
          />
          <MetricCard
            label="Avis publiés"
            value={String(data.reviews_count)}
            icon="💬"
            color="#3b82f6"
          />
          <MetricCard
            label="Recommandation"
            value={`${data.recommendation_rate}%`}
            icon="👍"
            color="#10b981"
          />
          <MetricCard
            label="Missions"
            value={String(data.jobs_count)}
            icon="🔧"
            color="#8b5cf6"
          />
        </View>

        {/* Critères détaillés */}
        {Object.keys(data.criteria_avg ?? {}).length > 0 && (
          <CriteriaSection criteria={data.criteria_avg} />
        )}

        {/* Badges */}
        {data.badges.length > 0 && (
          <BadgesSection badges={data.badges} />
        )}

        {/* Liste des avis */}
        <Text style={styles.sectionTitle}>
          {data.reviews_count} avis publiés
        </Text>

        {data.reviews.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>⭐</Text>
            <Text style={styles.emptyText}>Aucun avis publié pour l'instant.</Text>
            <Text style={styles.emptySubtext}>
              Les avis apparaissent après la validation d'une intervention.
            </Text>
          </View>
        ) : (
          data.reviews.map(review => (
            <ReviewCard
              key={review.id}
              review={review}
              onRespond={() =>
                openRespondModal(review.id, review.my_response?.body)
              }
            />
          ))
        )}
      </ScrollView>

      {/* Modal réponse */}
      <Modal
        visible={respondModal}
        animationType="slide"
        transparent
        onRequestClose={() => setRespondModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Répondre à l'avis</Text>
            <Text style={styles.modalSubtitle}>
              Répondez de façon professionnelle. Votre réponse sera visible par tous.
            </Text>
            <TextInput
              style={styles.modalInput}
              value={respondText}
              onChangeText={setRespondText}
              multiline
              numberOfLines={5}
              placeholder="Votre réponse professionnelle..."
              placeholderTextColor="#9ca3af"
              maxLength={1000}
            />
            <Text style={styles.charCount}>{respondText.length}/1000</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setRespondModal(false)}
              >
                <Text style={styles.cancelBtnText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, respondLoading && styles.disabledBtn]}
                onPress={handleRespond}
                disabled={respondLoading}
              >
                {respondLoading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.confirmBtnText}>Publier</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function MetricCard({ label, value, icon, color }: {
  label: string; value: string; icon: string; color: string;
}) {
  return (
    <View style={[styles.metricCard, { borderTopColor: color }]}>
      <Text style={styles.metricIcon}>{icon}</Text>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function CriteriaSection({ criteria }: { criteria: CriteriaAvg }) {
  const entries = Object.entries(CRITERION_LABELS) as [keyof CriteriaAvg, string][];
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Critères détaillés</Text>
      {entries.map(([key, label]) => {
        const score = criteria[key];
        if (score == null) return null;
        const pct = ((score / 5) * 100).toFixed(0);
        return (
          <View key={key} style={styles.criterionRow}>
            <Text style={styles.criterionLabel}>{label}</Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${pct}%` as never }]} />
            </View>
            <Text style={styles.criterionScore}>{Number(score).toFixed(1)}</Text>
          </View>
        );
      })}
    </View>
  );
}

function BadgesSection({ badges }: { badges: ArtisanBadge[] }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Mes badges</Text>
      <View style={styles.badgesWrap}>
        {badges.map(badge => (
          <View key={badge.badge_code} style={styles.badgeChip}>
            <Text style={styles.badgeIcon}>{badge.icon}</Text>
            <Text style={styles.badgeLabel}>{badge.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ReviewCard({ review, onRespond }: {
  review: ArtisanReviewsDashboard['reviews'][0];
  onRespond: () => void;
}) {
  return (
    <View style={styles.reviewCard}>
      {/* Étoiles */}
      <View style={styles.reviewHeader}>
        <Text style={styles.reviewStars}>
          {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
        </Text>
        <Text style={styles.reviewDate}>
          {review.published_at
            ? new Date(review.published_at).toLocaleDateString('fr-FR')
            : ''}
        </Text>
      </View>

      {review.title ? (
        <Text style={styles.reviewTitle}>{review.title}</Text>
      ) : null}

      {review.body ? (
        <Text style={styles.reviewBody}>{review.body}</Text>
      ) : null}

      <View style={styles.recommendBadge}>
        <Text style={styles.recommendText}>
          {review.would_recommend ? '👍 Recommande' : '👎 Ne recommande pas'}
        </Text>
      </View>

      {/* Réponse existante */}
      {review.my_response ? (
        <View style={styles.responseBlock}>
          <Text style={styles.responseLabel}>Votre réponse :</Text>
          <Text style={styles.responseBody}>{review.my_response.body}</Text>
        </View>
      ) : null}

      {/* Bouton réponse */}
      <TouchableOpacity style={styles.respondBtn} onPress={onRespond}>
        <Text style={styles.respondBtnText}>
          {review.my_response ? '✏️ Modifier la réponse' : '💬 Répondre'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: '#f9fafb' },
  center:       { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  container:    { padding: 16, paddingBottom: 40 },
  header:       { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  backArrow:    { marginRight: 12 },
  backArrowText:{ fontSize: 22, color: '#374151' },
  headerTitle:  { fontSize: 20, fontWeight: '800', color: '#111827' },
  errorText:    { fontSize: 16, color: '#6b7280', marginBottom: 16 },
  retryBtn:     { backgroundColor: '#f97316', borderRadius: 10, padding: 12 },
  retryBtnText: { color: '#fff', fontWeight: '700' },
  metricsGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  metricCard:   { width: '47%', backgroundColor: '#fff', borderRadius: 14, padding: 14,
                  borderWidth: 1, borderColor: '#e5e7eb', borderTopWidth: 3, alignItems: 'center' },
  metricIcon:   { fontSize: 22, marginBottom: 4 },
  metricValue:  { fontSize: 22, fontWeight: '900' },
  metricLabel:  { fontSize: 11, color: '#6b7280', marginTop: 2 },
  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12,
                  borderWidth: 1, borderColor: '#e5e7eb' },
  cardTitle:    { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 12 },
  criterionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  criterionLabel: { width: 120, fontSize: 13, color: '#374151' },
  barTrack:     { flex: 1, height: 6, backgroundColor: '#e5e7eb', borderRadius: 3, marginHorizontal: 8 },
  barFill:      { height: 6, backgroundColor: '#f97316', borderRadius: 3 },
  criterionScore: { width: 28, fontSize: 12, fontWeight: '700', color: '#374151', textAlign: 'right' },
  badgesWrap:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badgeChip:    { flexDirection: 'row', alignItems: 'center', gap: 4,
                  backgroundColor: '#fff7ed', borderRadius: 20, paddingVertical: 6,
                  paddingHorizontal: 12, borderWidth: 1, borderColor: '#fed7aa' },
  badgeIcon:    { fontSize: 16 },
  badgeLabel:   { fontSize: 12, fontWeight: '600', color: '#ea580c' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#111827', marginBottom: 12 },
  emptyCard:    { backgroundColor: '#fff', borderRadius: 16, padding: 24,
                  alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  emptyIcon:    { fontSize: 40, marginBottom: 12 },
  emptyText:    { fontSize: 16, fontWeight: '700', color: '#374151', marginBottom: 6 },
  emptySubtext: { fontSize: 14, color: '#9ca3af', textAlign: 'center' },
  reviewCard:   { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12,
                  borderWidth: 1, borderColor: '#e5e7eb' },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  reviewStars:  { fontSize: 16, color: '#f59e0b' },
  reviewDate:   { fontSize: 12, color: '#9ca3af' },
  reviewTitle:  { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 6 },
  reviewBody:   { fontSize: 14, color: '#374151', lineHeight: 20, marginBottom: 8 },
  recommendBadge: { marginBottom: 10 },
  recommendText:  { fontSize: 12, color: '#6b7280' },
  responseBlock:  { backgroundColor: '#f0fdf4', borderRadius: 10, padding: 12, marginBottom: 10,
                    borderLeftWidth: 3, borderLeftColor: '#16a34a' },
  responseLabel:  { fontSize: 12, fontWeight: '700', color: '#16a34a', marginBottom: 4 },
  responseBody:   { fontSize: 13, color: '#374151' },
  respondBtn:     { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10, padding: 10,
                    alignItems: 'center' },
  respondBtnText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },
  // Modal
  modalOverlay:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard:      { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
                    padding: 24 },
  modalTitle:     { fontSize: 18, fontWeight: '800', color: '#111827', marginBottom: 6 },
  modalSubtitle:  { fontSize: 13, color: '#6b7280', marginBottom: 16 },
  modalInput:     { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 12, padding: 14,
                    fontSize: 14, color: '#111827', textAlignVertical: 'top', minHeight: 120 },
  charCount:      { fontSize: 12, color: '#9ca3af', textAlign: 'right', marginBottom: 16 },
  modalActions:   { flexDirection: 'row', gap: 12 },
  cancelBtn:      { flex: 1, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 12,
                    padding: 14, alignItems: 'center' },
  cancelBtnText:  { fontWeight: '600', color: '#374151' },
  confirmBtn:     { flex: 1, backgroundColor: '#f97316', borderRadius: 12, padding: 14,
                    alignItems: 'center' },
  disabledBtn:    { opacity: 0.5 },
  confirmBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
