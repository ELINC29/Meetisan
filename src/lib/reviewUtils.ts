// Utilitaires purs pour les avis — sans dépendance Supabase
import type { CriteriaAvg } from '../types/reviews';

export function formatRating(rating: number | null): string {
  if (rating === null || rating === undefined) return '—';
  return rating.toFixed(1);
}

export function formatRecommendation(rate: number): string {
  return `${rate} % recommandent`;
}

export function getRatingStars(rating: number): string {
  const full  = Math.floor(rating);
  const half  = rating - full >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(empty);
}

export function computeCriteriaAvg(criteria: CriteriaAvg): number | null {
  const values = Object.values(criteria).filter((v): v is number => v != null);
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}
