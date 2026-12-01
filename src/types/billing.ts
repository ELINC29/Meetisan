// Types Mission 012 — Abonnements, monétisation, publicité, infrastructure financière

// ── Plans commerciaux ────────────────────────────────────────────────────────
export type PlanCode =
  | 'artisan_starter'
  | 'artisan_pro'
  | 'artisan_business'
  | 'artisan_elite'
  | 'business_essential'
  | 'business_pro'
  | 'business_corporate'
  | 'business_enterprise';

export type PlanTargetType = 'artisan' | 'business';
export type BillingPeriod = 'monthly' | 'annual';
export type PlanStatus = 'active' | 'deprecated' | 'draft';

export interface CommercialPlan {
  id: string;
  code: PlanCode;
  name: string;
  description: string | null;
  target_type: PlanTargetType;
  price_monthly_xof: number;
  price_annual_xof: number | null;
  trial_days: number;
  is_free: boolean;
  status: PlanStatus;
  sort_order: number;
  features: Record<string, unknown>;
  quotas: Record<string, unknown>;
  conditions: string | null;
  valid_from: string;
  valid_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlanFeature {
  id: string;
  plan_id: string;
  feature_code: string;
  feature_label: string;
  is_included: boolean;
  quota_value: number | null;
  quota_unit: string | null;
  sort_order: number;
}

// ── Entitlements (droits) ────────────────────────────────────────────────────
export type EntitlementType = 'boolean' | 'quota' | 'limit';

export interface Entitlement {
  feature_code: string;
  feature_label: string;
  type: EntitlementType;
  is_enabled: boolean;
  quota_used: number;
  quota_max: number | null;
  reset_period: 'daily' | 'monthly' | 'annual' | 'never' | null;
}

export interface EntitlementCheck {
  has_access: boolean;
  reason: string | null;
  quota_remaining: number | null;
}

// ── Abonnements ──────────────────────────────────────────────────────────────
export type SubscriptionStatus =
  | 'pending'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'grace_period'
  | 'expired'
  | 'cancelled'
  | 'suspended';

export interface Subscription {
  id: string;
  user_id: string;
  org_id: string | null;
  plan_id: string;
  status: SubscriptionStatus;
  billing_period: BillingPeriod;
  current_period_start: string;
  current_period_end: string;
  trial_start: string | null;
  trial_end: string | null;
  grace_period_end: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  auto_renew: boolean;
  created_at: string;
  updated_at: string;
  plan?: CommercialPlan;
}

export interface SubscriptionHistoryEntry {
  id: string;
  subscription_id: string;
  from_status: SubscriptionStatus | null;
  to_status: SubscriptionStatus;
  from_plan_id: string | null;
  to_plan_id: string;
  changed_at: string;
  changed_by: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
}

// ── Commandes ────────────────────────────────────────────────────────────────
export type OrderStatus = 'pending' | 'confirmed' | 'cancelled' | 'refunded';
export type OrderType = 'subscription' | 'boost' | 'ad_campaign' | 'one_time';

export interface Order {
  id: string;
  user_id: string;
  org_id: string | null;
  order_type: OrderType;
  plan_id: string | null;
  billing_period: BillingPeriod | null;
  reference: string;
  amount_xof: number;
  discount_xof: number;
  total_xof: number;
  coupon_id: string | null;
  status: OrderStatus;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ── Paiements ────────────────────────────────────────────────────────────────
export type PaymentStatus =
  | 'initiated'
  | 'pending'
  | 'succeeded'
  | 'failed'
  | 'expired'
  | 'cancelled'
  | 'refunded'
  | 'partially_refunded';

export type PaymentProvider = 'wave' | 'orange_money' | 'cinetpay' | 'paydunya' | 'manual' | 'other';
export type PaymentMethod = 'mobile_money' | 'card' | 'manual_transfer' | 'other';

export interface Payment {
  id: string;
  order_id: string;
  provider: PaymentProvider;
  method: PaymentMethod | null;
  provider_reference: string | null;
  internal_reference: string;
  amount_xof: number;
  fee_xof: number;
  net_xof: number;
  currency: string;
  status: PaymentStatus;
  initiated_at: string;
  confirmed_at: string | null;
  failed_at: string | null;
  expires_at: string | null;
  refunded_at: string | null;
  refund_amount_xof: number | null;
  webhook_received_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface PaymentAttempt {
  id: string;
  payment_id: string;
  attempt_number: number;
  status: PaymentStatus;
  error_code: string | null;
  error_message: string | null;
  provider_response: Record<string, unknown>;
  attempted_at: string;
}

// ── Paiements manuels ────────────────────────────────────────────────────────
export type ManualPaymentStatus = 'pending' | 'validated' | 'rejected';

export interface ManualPayment {
  id: string;
  order_id: string;
  declared_by: string;
  reference: string | null;
  amount_xof: number;
  receipt_url: string | null;
  status: ManualPaymentStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

// ── Registre financier ───────────────────────────────────────────────────────
export type LedgerEntryType =
  | 'subscription_revenue'
  | 'boost_revenue'
  | 'ad_revenue'
  | 'business_revenue'
  | 'promotion_discount'
  | 'refund'
  | 'provider_fee'
  | 'correction';

export type LedgerDirection = 'credit' | 'debit';

export interface LedgerEntry {
  id: string;
  entry_type: LedgerEntryType;
  direction: LedgerDirection;
  amount_xof: number;
  reference_id: string | null;
  reference_table: string | null;
  description: string;
  idempotency_key: string;
  created_at: string;
}

// ── Boosts de visibilité ─────────────────────────────────────────────────────
export type BoostStatus = 'pending' | 'active' | 'expired' | 'cancelled';
export type BoostType = 'flash' | 'weekend' | 'weekly' | 'premium';

export interface BoostOffer {
  id: string;
  code: BoostType;
  name: string;
  description: string;
  duration_hours: number;
  price_xof: number;
  is_active: boolean;
  sort_order: number;
}

export interface ArtisanBoost {
  id: string;
  artisan_id: string;
  offer_id: string;
  order_id: string;
  status: BoostStatus;
  zone: string | null;
  category: string | null;
  starts_at: string | null;
  ends_at: string | null;
  impressions: number;
  clicks: number;
  created_at: string;
  updated_at: string;
  offer?: BoostOffer;
}

// ── Publicité et campagnes ────────────────────────────────────────────────────
export type AdStatus = 'draft' | 'pending_review' | 'active' | 'paused' | 'completed' | 'rejected';
export type AdFormat = 'banner' | 'card' | 'sponsored_listing' | 'interstitial';

export interface Advertiser {
  id: string;
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdCampaign {
  id: string;
  advertiser_id: string;
  name: string;
  budget_xof: number;
  spent_xof: number;
  status: AdStatus;
  starts_at: string;
  ends_at: string;
  targeting: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AdCreative {
  id: string;
  campaign_id: string;
  format: AdFormat;
  title: string | null;
  body: string | null;
  image_url: string | null;
  cta_label: string | null;
  cta_url: string | null;
  status: AdStatus;
  impressions: number;
  clicks: number;
  created_at: string;
  updated_at: string;
}

// ── Promotions et coupons ─────────────────────────────────────────────────────
export type DiscountType = 'fixed_xof' | 'percentage';
export type CouponStatus = 'active' | 'expired' | 'depleted';

export interface Coupon {
  id: string;
  code: string;
  discount_type: DiscountType;
  discount_value: number;
  applicable_plan_ids: string[] | null;
  valid_from: string;
  valid_until: string | null;
  max_uses: number | null;
  max_uses_per_user: number;
  current_uses: number;
  budget_xof: number | null;
  conditions: string | null;
  status: CouponStatus;
  created_at: string;
  updated_at: string;
}

export interface CouponUsage {
  id: string;
  coupon_id: string;
  user_id: string;
  order_id: string;
  discount_applied_xof: number;
  used_at: string;
}

// ── Partenariats commerciaux ──────────────────────────────────────────────────
export type PartnerType =
  | 'hardware_store'
  | 'appliance_store'
  | 'auto_parts'
  | 'professional_brand'
  | 'training_center'
  | 'maintenance_company'
  | 'other';

export type PartnerStatus = 'pending' | 'active' | 'suspended' | 'terminated';

export interface Partner {
  id: string;
  name: string;
  partner_type: PartnerType;
  description: string | null;
  website: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  logo_url: string | null;
  status: PartnerStatus;
  conditions: string | null;
  valid_from: string | null;
  valid_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface PartnerOffer {
  id: string;
  partner_id: string;
  title: string;
  description: string | null;
  coupon_code: string | null;
  discount_text: string | null;
  valid_from: string | null;
  valid_until: string | null;
  is_active: boolean;
  impressions: number;
  clicks: number;
  created_at: string;
}

// ── Analytics commerciaux ─────────────────────────────────────────────────────
export interface RevenueMetrics {
  period_start: string;
  period_end: string;
  mrr_xof: number;
  arr_estimated_xof: number;
  active_subscribers: number;
  new_subscribers: number;
  churned_subscribers: number;
  churn_rate: number;
  arpu_xof: number;
  conversion_rate: number;
  revenue_by_plan: Record<string, number>;
  revenue_boost_xof: number;
  revenue_ad_xof: number;
  revenue_business_xof: number;
  provider_fees_xof: number;
  loyalty_cost_xof: number;
}

// ── Notifications commerciales ────────────────────────────────────────────────
export type BillingNotifType =
  | 'subscription_activated'
  | 'subscription_expiring_soon'
  | 'subscription_expired'
  | 'payment_confirmed'
  | 'payment_failed'
  | 'subscription_renewed'
  | 'plan_changed'
  | 'boost_activated'
  | 'boost_expired'
  | 'coupon_available';
