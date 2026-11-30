import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../src/hooks/useAuth";
import {
  checkReviewEligibility,
  submitReview,
} from "../../src/lib/reviews";
import type { ReviewCriterion } from "../../src/types/reviews";
import { CRITERION_LABELS } from "../../src/types/reviews";

type CriteriaScores = Partial<Record<ReviewCriterion, number>>;

const CRITERIA: ReviewCriterion[] = ['quality', 'punctuality', 'communication', 'value'];

export default function ReviewScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [loading, setLoading]         = useState(true);
  const [submitting, setSubmitting]   = useState(false);
  const [eligible, setEligible]       = useState(false);
  const [ineligibleReason, setIneligibleReason] = useState<string | null>(null);

  const [rating, setRating]           = useState(0);
  const [title, setTitle]             = useState('');
  const [body, setBody]               = useState('');
  const [wouldRecommend, setWouldRecommend] = useState(true);
  const [criteria, setCriteria]       = useState<CriteriaScores>({});

  useEffect(() => {
    if (!bookingId || !user) return;
    checkReviewEligibility(bookingId as string)
      .then(({ eligible: ok, reason }) => {
        setEligible(ok);
        if (!ok) setIneligibleReason(reason ?? null);
      })
      .finally(() => setLoading(false));
  }, [bookingId, user]);

  const setCriterion = (k: ReviewCriterion, v: number) =>
    setCriteria(prev => ({ ...prev, [k]: v }));

  const canSubmit = rating >= 1 && rating <= 5 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit || !bookingId) return;
    setSubmitting(true);
    try {
      const result = await submitReview({
        bookingId: bookingId as string,
        rating,
        title:    title.trim() || undefined,
        body:     body.trim()  || undefined,
        wouldRecommend,
        criteria,
      });
      if (result.success) {
        Alert.alert(
          'Avis soumis',
          'Votre avis sera publié sous 48h. Merci !',
          [{ text: 'OK', onPress: () => router.back() }],
        );
      } else {
        Alert.alert('Erreur', result.reason ?? 'Une erreur est survenue.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#f97316" />
      </SafeAreaView>
    );
  }

  if (!eligible) {
    const messages: Record<string, string> = {
      booking_not_found:        'Réservation introuvable.',
      not_your_booking:         'Cette réservation ne vous appartient pas.',
      booking_not_completed:    'L\'intervention doit être terminée avant de déposer un avis.',
      review_window_expired:    'Le délai pour déposer un avis (60 jours) est expiré.',
      review_already_submitted: 'Vous avez déjà déposé un avis pour cette intervention.',
    };
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.icon}>🚫</Text>
        <Text style={styles.ineligibleTitle}>Avis non disponible</Text>
        <Text style={styles.ineligibleBody}>
          {ineligibleReason ? (messages[ineligibleReason] ?? ineligibleReason) : 'Impossible de déposer un avis.'}
        </Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Retour</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backArrow}>
            <Text style={styles.backArrowText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Laisser un avis</Text>
        </View>

        {/* Note globale */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Note globale *</Text>
          <View style={styles.starsRow}>
            {[1,2,3,4,5].map(n => (
              <TouchableOpacity key={n} onPress={() => setRating(n)} style={styles.starBtn}>
                <Text style={[styles.star, n <= rating && styles.starActive]}>★</Text>
              </TouchableOpacity>
            ))}
          </View>
          {rating > 0 && (
            <Text style={styles.ratingLabel}>
              {['','Très décevant','Décevant','Correct','Bien','Excellent'][rating]}
            </Text>
          )}
        </View>

        {/* Critères détaillés */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Critères détaillés</Text>
          {CRITERIA.map(criterion => (
            <View key={criterion} style={styles.criterionRow}>
              <Text style={styles.criterionLabel}>{CRITERION_LABELS[criterion]}</Text>
              <View style={styles.miniStars}>
                {[1,2,3,4,5].map(n => (
                  <TouchableOpacity key={n} onPress={() => setCriterion(criterion, n)}>
                    <Text style={[styles.miniStar, (criteria[criterion] ?? 0) >= n && styles.miniStarActive]}>
                      ★
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
        </View>

        {/* Titre (optionnel) */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Titre <Text style={styles.optional}>(optionnel)</Text></Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Résumez votre expérience en quelques mots"
            placeholderTextColor="#9ca3af"
            maxLength={120}
          />
        </View>

        {/* Commentaire (optionnel) */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Commentaire <Text style={styles.optional}>(optionnel)</Text></Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            value={body}
            onChangeText={setBody}
            placeholder="Décrivez votre expérience en détail..."
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={4}
            maxLength={1000}
          />
          <Text style={styles.charCount}>{body.length}/1000</Text>
        </View>

        {/* Recommandation */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Recommanderiez-vous cet artisan ?</Text>
          <View style={styles.recommendRow}>
            <TouchableOpacity
              style={[styles.recommendBtn, wouldRecommend && styles.recommendBtnActive]}
              onPress={() => setWouldRecommend(true)}
            >
              <Text style={[styles.recommendBtnText, wouldRecommend && styles.recommendBtnTextActive]}>
                👍 Oui
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.recommendBtn, !wouldRecommend && styles.recommendBtnDanger]}
              onPress={() => setWouldRecommend(false)}
            >
              <Text style={[styles.recommendBtnText, !wouldRecommend && styles.recommendBtnTextDanger]}>
                👎 Non
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Notice publication */}
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            ℹ️ Votre avis sera examiné et publié sous 48h. Il ne peut pas être modifié après publication.
          </Text>
        </View>

        {/* Bouton soumettre */}
        <TouchableOpacity
          style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={!canSubmit}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>Soumettre l'avis</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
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
  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12,
                  borderWidth: 1, borderColor: '#e5e7eb' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 12 },
  optional:     { fontSize: 13, fontWeight: '400', color: '#9ca3af' },
  starsRow:     { flexDirection: 'row', gap: 8, marginBottom: 8 },
  starBtn:      { padding: 4 },
  star:         { fontSize: 36, color: '#d1d5db' },
  starActive:   { color: '#f59e0b' },
  ratingLabel:  { fontSize: 14, color: '#6b7280', fontStyle: 'italic' },
  criterionRow: { flexDirection: 'row', justifyContent: 'space-between',
                  alignItems: 'center', marginBottom: 10 },
  criterionLabel: { fontSize: 14, color: '#374151', flex: 1 },
  miniStars:    { flexDirection: 'row', gap: 4 },
  miniStar:     { fontSize: 22, color: '#d1d5db' },
  miniStarActive: { color: '#f59e0b' },
  input:        { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 10,
                  padding: 12, fontSize: 14, color: '#111827' },
  textarea:     { minHeight: 100, textAlignVertical: 'top' },
  charCount:    { fontSize: 12, color: '#9ca3af', textAlign: 'right', marginTop: 4 },
  recommendRow: { flexDirection: 'row', gap: 12 },
  recommendBtn: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 1,
                  borderColor: '#d1d5db', alignItems: 'center' },
  recommendBtnActive: { backgroundColor: '#dcfce7', borderColor: '#16a34a' },
  recommendBtnDanger: { backgroundColor: '#fee2e2', borderColor: '#dc2626' },
  recommendBtnText: { fontSize: 15, fontWeight: '600', color: '#6b7280' },
  recommendBtnTextActive: { color: '#16a34a' },
  recommendBtnTextDanger: { color: '#dc2626' },
  notice:       { backgroundColor: '#fffbeb', borderRadius: 12, padding: 12,
                  borderWidth: 1, borderColor: '#fde68a', marginBottom: 16 },
  noticeText:   { fontSize: 13, color: '#92400e' },
  submitBtn:    { backgroundColor: '#f97316', borderRadius: 14, padding: 16,
                  alignItems: 'center' },
  submitBtnDisabled: { opacity: 0.4 },
  submitBtnText:{ color: '#fff', fontSize: 16, fontWeight: '800' },
  icon:         { fontSize: 48, marginBottom: 16 },
  ineligibleTitle: { fontSize: 20, fontWeight: '800', color: '#111827', marginBottom: 8 },
  ineligibleBody: { fontSize: 15, color: '#6b7280', textAlign: 'center', marginBottom: 24 },
  backBtn:      { backgroundColor: '#f97316', borderRadius: 12, paddingVertical: 12,
                  paddingHorizontal: 24 },
  backBtnText:  { color: '#fff', fontSize: 15, fontWeight: '700' },
});
