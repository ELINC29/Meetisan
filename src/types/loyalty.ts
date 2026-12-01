// Types Mission 011 — Fidélisation, rétention, maintenance préventive

// ── Niveaux de fidélité ──────────────────────────────────────────────────────
export type TierCode = 'classic' | 'silver' | 'gold' | 'elite';

export interface LoyaltyTier {
  id: number;
  code: TierCode;
  label: string;
  min_points: number;
  max_points: number | null;
  color: string | null;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

// ── Règles d'attribution ─────────────────────────────────────────────────────
export interface LoyaltyRule {
  id: string;
  code: string;
  label: string;
  points: number;
  event_type: string;
  conditions: Record<string, unknown>;
  max_per_day: number | null;
  max_per_month: number | null;
  max_lifetime: number | null;
  is_active: boolean;
  valid_from: string | null;
  valid_until: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

// ── Compte de fidélité ───────────────────────────────────────────────────────
export interface LoyaltyAccount {
  id: string;
  user_id: string;
  referral_code: string;
  tier_code: TierCode;
  points_balance: number;
  points_pending: number;
  points_lifetime: number;
  points_spent: number;
  points_expired: number;
  referred_by_id: string | null;
  created_at: string;
  updated_at: string;
}

// ── Transactions ─────────────────────────────────────────────────────────────
export type TransactionType = 'earn' | 'spend' | 'expire' | 'cancel' | 'adjust' | 'bonus';

export interface LoyaltyTransaction {
  id: string;
  account_id: string;
  rule_id: string | null;
  transaction_type: TransactionType;
  points: number;
  balance_after: number;
  event_type: string | null;
  reference_id: string | null;
  reference_table: string | null;
  description: string | null;
  idempotency_key: string | null;
  status: 'pending' | 'confirmed' | 'cancelled';
  expires_at: string | null;
  created_at: string;
}

// ── Parrainage ───────────────────────────────────────────────────────────────
export type ReferralStatus = 'pending' | 'qualified' | 'rewarded' | 'expired' | 'fraud';

export interface Referral {
  id: string;
  referrer_id: string;
  referred_user_id: string;
  referral_code: string;
  status: ReferralStatus;
  qualified_at: string | null;
  rewarded_at: string | null;
  reward_tx_id: string | null;
  created_at: string;
}

// ── Récompenses ──────────────────────────────────────────────────────────────
export type RewardType = 'discount' | 'coupon' | 'advantage' | 'promo' | 'other';

export interface LoyaltyReward {
  id: string;
  code: string;
  title: string;
  description: string | null;
  reward_type: RewardType;
  cost_points: number;
  value_xof: number | null;
  conditions: string | null;
  min_tier: TierCode | null;
  stock: number | null;
  stock_reserved: number;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
  is_financial: boolean;
  created_at: string;
  updated_at: string;
}

export interface RewardRedemption {
  id: string;
  account_id: string;
  reward_id: string;
  tx_id: string | null;
  status: 'reserved' | 'used' | 'expired' | 'cancelled';
  reserved_at: string;
  used_at: string | null;
  expires_at: string | null;
  code_used: string | null;
  created_at: string;
}

// ── Dashboard fidélité ───────────────────────────────────────────────────────
export interface LoyaltyDashboard {
  success: boolean;
  has_account: boolean;
  referral_code?: string;
  points_balance?: number;
  points_pending?: number;
  points_lifetime?: number;
  tier?: LoyaltyTier;
  next_tier?: LoyaltyTier | null;
  points_to_next?: number;
  recent_transactions?: LoyaltyTransaction[];
}

// ── Organisations (fondations Business) ─────────────────────────────────────
export type OrgType =
  | 'company' | 'property_manager' | 'residence'
  | 'restaurant' | 'hotel' | 'school' | 'fleet' | 'other';

export type OrgRole = 'owner' | 'admin' | 'manager' | 'member';

export interface Organization {
  id: string;
  name: string;
  org_type: OrgType;
  siret: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  owner_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrgMember {
  id: string;
  org_id: string;
  user_id: string;
  role: OrgRole;
  is_active: boolean;
  joined_at: string;
}
