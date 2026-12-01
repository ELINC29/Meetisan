import { supabase } from './supabase';
import type { LoyaltyDashboard, LoyaltyAccount, Referral } from '../types/loyalty';

// ── Compte de fidélité ───────────────────────────────────────────────────────

export async function ensureLoyaltyAccount(): Promise<{
  data: { created: boolean; account: LoyaltyAccount } | null;
  error: string | null;
}> {
  const { data, error } = await supabase.rpc('ensure_loyalty_account');
  if (error) return { data: null, error: error.message };
  if (!data?.success) return { data: null, error: data?.reason ?? 'Erreur inconnue' };
  return { data: { created: data.created, account: data.account as LoyaltyAccount }, error: null };
}

export async function getLoyaltyDashboard(): Promise<{
  data: LoyaltyDashboard | null;
  error: string | null;
}> {
  const { data, error } = await supabase.rpc('get_loyalty_dashboard');
  if (error) return { data: null, error: error.message };
  return { data: data as LoyaltyDashboard, error: null };
}

// ── Parrainage ───────────────────────────────────────────────────────────────

export async function applyReferralCode(code: string): Promise<{
  success: boolean;
  reason?: string;
}> {
  const { data, error } = await supabase.rpc('apply_referral_code', { p_code: code });
  if (error) return { success: false, reason: error.message };
  return { success: data?.success ?? false, reason: data?.reason };
}

export async function getMyReferrals(): Promise<{ data: Referral[] | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: null, error: 'Non authentifié' };

  const { data: account } = await supabase
    .from('loyalty_accounts')
    .select('id')
    .eq('user_id', user.id)
    .single();

  if (!account) return { data: [], error: null };

  const { data, error } = await supabase
    .from('referrals')
    .select('*')
    .eq('referrer_id', account.id)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: data as Referral[], error: null };
}

// ── Budget / dépenses ────────────────────────────────────────────────────────

export async function getBudgetSummary(year: number, month?: number): Promise<{
  data: {
    success: boolean;
    period_start: string;
    period_end: string;
    total_declared: number;
    total_confirmed: number;
    by_type: Record<string, number>;
  } | null;
  error: string | null;
}> {
  const { data, error } = await supabase.rpc('get_budget_summary', {
    p_year: year,
    p_month: month ?? null,
  });
  if (error) return { data: null, error: error.message };
  return { data, error: null };
}

// ── Niveaux ──────────────────────────────────────────────────────────────────

export { TIER_LABELS, TIER_COLORS, getTierProgress } from './loyaltyUtils';

// ── LOT 20 — Analytics et rétention ─────────────────────────────────────────

export interface RetentionStats {
  period: string;
  new_clients: number;
  returning_clients: number;
  total_bookings: number;
  avg_bookings_per_client: number;
  retention_rate: number;
}

export async function trackRetentionEvent(
  eventType: string,
  userId: string,
  referenceId?: string,
  referenceTable?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  await supabase.from('retention_events').insert({
    user_id: userId,
    event_type: eventType,
    reference_id: referenceId ?? null,
    reference_table: referenceTable ?? null,
    metadata: metadata ?? null,
  });
}

export async function getRetentionStats(months = 6): Promise<{
  data: RetentionStats[] | null;
  error: string | null;
}> {
  const since = new Date();
  since.setMonth(since.getMonth() - months);

  const { data, error } = await supabase
    .from('retention_events')
    .select('user_id, event_type, occurred_at')
    .gte('occurred_at', since.toISOString())
    .eq('event_type', 'booking_completed')
    .order('occurred_at', { ascending: true });

  if (error) return { data: null, error: error.message };
  if (!data) return { data: [], error: null };

  const byMonth = new Map<string, { users: Set<string>; count: number }>();
  for (const e of data) {
    const month = (e.occurred_at as string).slice(0, 7);
    const bucket = byMonth.get(month) ?? { users: new Set<string>(), count: 0 };
    bucket.users.add(e.user_id as string);
    bucket.count++;
    byMonth.set(month, bucket);
  }

  const months_list = Array.from(byMonth.keys()).sort();
  const knownUsers = new Set<string>();
  const stats: RetentionStats[] = months_list.map((month) => {
    const bucket = byMonth.get(month)!;
    let new_clients = 0;
    let returning_clients = 0;
    bucket.users.forEach((u) => {
      if (knownUsers.has(u)) returning_clients++;
      else { new_clients++; knownUsers.add(u); }
    });
    const total = bucket.users.size;
    return {
      period: month,
      new_clients,
      returning_clients,
      total_bookings: bucket.count,
      avg_bookings_per_client: total > 0 ? Math.round((bucket.count / total) * 10) / 10 : 0,
      retention_rate: total > 0 ? Math.round((returning_clients / total) * 100) : 0,
    };
  });

  return { data: stats, error: null };
}

export async function getLoyaltyAnalytics(): Promise<{
  data: {
    tier_distribution: Record<string, number>;
    points_issued_30d: number;
    active_referrals: number;
  } | null;
  error: string | null;
}> {
  const since30d = new Date(Date.now() - 30 * 86400000).toISOString();
  const [tiers, points30d, referrals] = await Promise.all([
    supabase.from('loyalty_accounts').select('tier_code'),
    supabase
      .from('loyalty_transactions')
      .select('points')
      .eq('type', 'earn')
      .gte('created_at', since30d),
    supabase.from('referrals').select('status').in('status', ['pending', 'qualified']),
  ]);

  if (tiers.error) return { data: null, error: tiers.error.message };

  const tier_distribution: Record<string, number> = {};
  (tiers.data ?? []).forEach((r) => {
    tier_distribution[r.tier_code] = (tier_distribution[r.tier_code] ?? 0) + 1;
  });

  const points_issued_30d = (points30d.data ?? []).reduce((s, r) => s + (r.points ?? 0), 0);
  const active_referrals = (referrals.data ?? []).length;

  return { data: { tier_distribution, points_issued_30d, active_referrals }, error: null };
}
