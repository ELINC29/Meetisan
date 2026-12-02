// Lib facturation — entitlements, abonnements, analytics
// Mission 012 — MEETISAN Monétisation

import { supabase } from './supabase';
import type {
  Subscription, CommercialPlan, EntitlementCheck,
  LedgerEntry, RevenueMetrics, Coupon,
} from '../types/billing';

// ── Abonnements ──────────────────────────────────────────────────────────────

export async function getMySubscription(userId: string): Promise<{
  data: (Subscription & { plan: CommercialPlan }) | null;
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, plan:commercial_plans(*)')
    .eq('user_id', userId)
    .in('status', ['trialing', 'active', 'past_due', 'grace_period', 'expired', 'cancelled'])
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (error && error.code !== 'PGRST116') return { data: null, error: error.message };
  return { data: (data as (Subscription & { plan: CommercialPlan }) | null), error: null };
}

export async function getActivePlans(targetType?: 'artisan' | 'business'): Promise<{
  data: CommercialPlan[] | null;
  error: string | null;
}> {
  let query = supabase
    .from('commercial_plans')
    .select('*')
    .eq('status', 'active')
    .order('sort_order');

  if (targetType) query = query.eq('target_type', targetType);

  const { data, error } = await query;
  if (error) return { data: null, error: error.message };
  return { data: data as CommercialPlan[], error: null };
}

// ── Entitlements ─────────────────────────────────────────────────────────────

export async function checkEntitlement(userId: string, featureCode: string): Promise<EntitlementCheck> {
  const { data, error } = await supabase
    .rpc('check_entitlement', { p_user_id: userId, p_feature_code: featureCode });

  if (error || !data) {
    return { has_access: false, reason: 'entitlement_check_failed', quota_remaining: null };
  }

  const result = data as { has_access: boolean; reason: string | null; quota_remaining: number | null };
  return {
    has_access: result.has_access,
    reason: result.reason ?? null,
    quota_remaining: result.quota_remaining ?? null,
  };
}

export async function getActiveSubscriptionDetails(userId: string) {
  const { data, error } = await supabase
    .rpc('get_active_subscription', { p_user_id: userId });

  if (error) return { data: null, error: error.message };
  return { data: data?.[0] ?? null, error: null };
}

// ── Coupon ───────────────────────────────────────────────────────────────────

export async function validateCoupon(
  couponCode: string,
  userId: string,
  planId: string,
  amountXof: number,
): Promise<{ data: { valid: boolean; discount_xof?: number; final_amount_xof?: number; reason?: string } | null; error: string | null }> {
  const { data, error } = await supabase
    .rpc('apply_coupon', {
      p_coupon_code: couponCode,
      p_user_id: userId,
      p_plan_id: planId,
      p_amount_xof: amountXof,
    });

  if (error) return { data: null, error: error.message };
  return { data: data as { valid: boolean; discount_xof?: number; final_amount_xof?: number; reason?: string }, error: null };
}

export async function getActiveCoupons(): Promise<{ data: Coupon[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('coupons')
    .select('*')
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: data as Coupon[], error: null };
}

// ── Registre financier ───────────────────────────────────────────────────────

export async function getLedgerEntries(
  limit = 50,
  entryType?: LedgerEntry['entry_type'],
): Promise<{ data: LedgerEntry[] | null; error: string | null }> {
  let query = supabase
    .from('financial_ledger')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (entryType) query = query.eq('entry_type', entryType);

  const { data, error } = await query;
  if (error) return { data: null, error: error.message };
  return { data: data as LedgerEntry[], error: null };
}

// ── Analytics commerciaux ─────────────────────────────────────────────────────

export async function getRevenueMetrics(periodMonths = 1): Promise<{
  data: Partial<RevenueMetrics> | null;
  error: string | null;
}> {
  const since = new Date();
  since.setMonth(since.getMonth() - periodMonths);

  const [subsRes, ledgerRes] = await Promise.all([
    supabase
      .from('subscriptions')
      .select('id, status, plan:commercial_plans(price_monthly_xof, billing_period, code)')
      .gte('created_at', since.toISOString()),
    supabase
      .from('financial_ledger')
      .select('entry_type, direction, amount_xof')
      .gte('created_at', since.toISOString()),
  ]);

  if (subsRes.error) return { data: null, error: subsRes.error.message };

  const subs = subsRes.data ?? [];
  const ledger = ledgerRes.data ?? [];

  const activeSubs = subs.filter(s => ['trialing', 'active', 'grace_period'].includes(s.status));
  const cancelledSubs = subs.filter(s => s.status === 'cancelled');

  // MRR: sum of monthly-equivalent subscription revenues
  let mrr = 0;
  activeSubs.forEach(s => {
    const plan = s.plan as unknown as { price_monthly_xof: number; billing_period: string; code: string } | null;
    if (plan && !plan.code.startsWith('artisan_starter')) {
      const monthly = plan.billing_period === 'annual'
        ? Math.round(plan.price_monthly_xof / 12)
        : plan.price_monthly_xof;
      mrr += monthly;
    }
  });

  const totalClients = activeSubs.length;
  const arpu = totalClients > 0 ? Math.round(mrr / totalClients) : 0;

  const revenueByPlan: Record<string, number> = {};
  activeSubs.forEach(s => {
    const plan = s.plan as unknown as { price_monthly_xof: number; code: string } | null;
    if (plan) revenueByPlan[plan.code] = (revenueByPlan[plan.code] ?? 0) + plan.price_monthly_xof;
  });

  const boostRevenue = ledger
    .filter(e => e.entry_type === 'boost_revenue' && e.direction === 'credit')
    .reduce((s, e) => s + (e as LedgerEntry).amount_xof, 0);
  const adRevenue = ledger
    .filter(e => e.entry_type === 'ad_revenue' && e.direction === 'credit')
    .reduce((s, e) => s + (e as LedgerEntry).amount_xof, 0);
  const providerFees = ledger
    .filter(e => e.entry_type === 'provider_fee' && e.direction === 'debit')
    .reduce((s, e) => s + (e as LedgerEntry).amount_xof, 0);

  const churnRate = subs.length > 0 ? cancelledSubs.length / subs.length : 0;

  return {
    data: {
      period_start: since.toISOString(),
      period_end: new Date().toISOString(),
      mrr_xof: mrr,
      arr_estimated_xof: mrr * 12,
      active_subscribers: activeSubs.length,
      new_subscribers: subs.length,
      churned_subscribers: cancelledSubs.length,
      churn_rate: parseFloat(churnRate.toFixed(4)),
      arpu_xof: arpu,
      conversion_rate: 0, // Requires free users count — computed separately
      revenue_by_plan: revenueByPlan,
      revenue_boost_xof: boostRevenue,
      revenue_ad_xof: adRevenue,
      revenue_business_xof: 0,
      provider_fees_xof: providerFees,
      loyalty_cost_xof: 0,
    },
    error: null,
  };
}
