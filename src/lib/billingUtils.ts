// Utilitaires de facturation — purs, sans Supabase (testables)
// Mission 012 — MEETISAN Monétisation

import type { CommercialPlan, Subscription, SubscriptionStatus, Coupon, ArtisanBoost } from '../types/billing';

// ── Plans ────────────────────────────────────────────────────────────────────

export function isPlanFree(plan: CommercialPlan): boolean {
  return plan.is_free || plan.price_monthly_xof === 0;
}

export function getPlanAnnualSavings(plan: CommercialPlan): number {
  if (!plan.price_annual_xof || plan.price_monthly_xof === 0) return 0;
  return Math.max(0, plan.price_monthly_xof * 12 - plan.price_annual_xof);
}

export function sortPlansByPrice(plans: CommercialPlan[]): CommercialPlan[] {
  return [...plans].sort((a, b) => a.price_monthly_xof - b.price_monthly_xof);
}

export function filterPlansByTarget(plans: CommercialPlan[], target: 'artisan' | 'business'): CommercialPlan[] {
  return plans.filter(p => p.target_type === target && p.status === 'active');
}

export function getPlanFeatureList(plan: CommercialPlan): string[] {
  return Object.entries(plan.features as Record<string, boolean>)
    .filter(([, v]) => v === true)
    .map(([k]) => k);
}

// ── Abonnements ──────────────────────────────────────────────────────────────

export function isSubscriptionActive(sub: Subscription): boolean {
  return ['trialing', 'active', 'grace_period'].includes(sub.status);
}

export function isSubscriptionExpired(sub: Subscription): boolean {
  return ['expired', 'cancelled', 'suspended'].includes(sub.status);
}

export function getDaysUntilSubscriptionExpiry(sub: Subscription): number {
  const diff = new Date(sub.current_period_end).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

export function isSubscriptionExpiringSoon(sub: Subscription, thresholdDays = 7): boolean {
  const days = getDaysUntilSubscriptionExpiry(sub);
  return days >= 0 && days <= thresholdDays;
}

export function isInTrialPeriod(sub: Subscription): boolean {
  if (!sub.trial_end) return false;
  return sub.status === 'trialing' && new Date(sub.trial_end) > new Date();
}

export function getSubscriptionStatusLabel(status: SubscriptionStatus): string {
  const labels: Record<SubscriptionStatus, string> = {
    pending: 'En attente',
    trialing: 'Essai gratuit',
    active: 'Actif',
    past_due: 'Paiement en retard',
    grace_period: 'Période de grâce',
    expired: 'Expiré',
    cancelled: 'Résilié',
    suspended: 'Suspendu',
  };
  return labels[status];
}

// ── Coupons ───────────────────────────────────────────────────────────────────

export function isCouponValid(coupon: Coupon): boolean {
  if (coupon.status !== 'active') return false;
  if (coupon.valid_until && new Date(coupon.valid_until) < new Date()) return false;
  if (coupon.max_uses != null && coupon.current_uses >= coupon.max_uses) return false;
  return true;
}

export function calculateDiscount(coupon: Coupon, amountXof: number): number {
  if (!isCouponValid(coupon)) return 0;
  if (coupon.discount_type === 'fixed_xof') {
    return Math.min(coupon.discount_value, amountXof);
  }
  return Math.min(Math.floor(amountXof * coupon.discount_value / 100), amountXof);
}

export function getFinalAmount(coupon: Coupon | null, amountXof: number): number {
  if (!coupon) return amountXof;
  return Math.max(0, amountXof - calculateDiscount(coupon, amountXof));
}

// ── Boosts ────────────────────────────────────────────────────────────────────

export function isBoostCurrentlyActive(boost: ArtisanBoost): boolean {
  return (
    boost.status === 'active' &&
    boost.starts_at != null &&
    boost.ends_at != null &&
    new Date(boost.starts_at) <= new Date() &&
    new Date(boost.ends_at) > new Date()
  );
}

export function getBoostHoursRemaining(boost: ArtisanBoost): number {
  if (!boost.ends_at) return 0;
  const diff = new Date(boost.ends_at).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 3600000));
}

// ── Revenus ───────────────────────────────────────────────────────────────────

export function computeMrr(subscriptions: Array<{ price_monthly_xof: number; billing_period: string; is_free: boolean; status: string }>): number {
  return subscriptions
    .filter(s => ['trialing', 'active', 'grace_period'].includes(s.status) && !s.is_free)
    .reduce((sum, s) => {
      const monthly = s.billing_period === 'annual'
        ? Math.round(s.price_monthly_xof / 12)
        : s.price_monthly_xof;
      return sum + monthly;
    }, 0);
}

export function computeChurnRate(total: number, churned: number): number {
  if (total === 0) return 0;
  return parseFloat((churned / total).toFixed(4));
}

export function computeArpu(mrr: number, activeSubscribers: number): number {
  if (activeSubscribers === 0) return 0;
  return Math.round(mrr / activeSubscribers);
}

// ── Validations de sécurité ───────────────────────────────────────────────────

export function validatePaymentAmount(declared: number, expected: number): boolean {
  return declared === expected && declared > 0;
}

export function validateOrderReference(reference: string): boolean {
  return /^ORD-[A-Z0-9]+-[A-Z0-9]+$/.test(reference);
}

export function validatePaymentReference(reference: string): boolean {
  return /^PAY-[A-Z0-9]+-[A-Z0-9]+$/.test(reference);
}

export function isIdempotencyKeyUnique(existing: string[], newKey: string): boolean {
  return !existing.includes(newKey);
}
