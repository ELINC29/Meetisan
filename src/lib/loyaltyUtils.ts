export const TIER_LABELS: Record<string, string> = {
  classic: 'Classic',
  silver: 'Silver',
  gold: 'Gold',
  elite: 'Elite',
};

export const TIER_COLORS: Record<string, string> = {
  classic: '#78716C',
  silver: '#94A3B8',
  gold: '#D97706',
  elite: '#7C3AED',
};

export function getTierProgress(pointsLifetime: number, minPoints: number, maxPoints: number | null): number {
  if (maxPoints === null) return 100;
  const range = maxPoints - minPoints;
  if (range <= 0) return 100;
  const progress = ((pointsLifetime - minPoints) / range) * 100;
  return Math.min(100, Math.max(0, progress));
}
