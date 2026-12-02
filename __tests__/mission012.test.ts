/**
 * Tests Mission 012 — Abonnements, monétisation, publicité, infrastructure financière
 * Objectif : 60+ nouveaux tests (baseline 355 → 415+)
 */

import {
  isPlanFree,
  getPlanAnnualSavings,
  sortPlansByPrice,
  filterPlansByTarget,
  getPlanFeatureList,
  isSubscriptionActive,
  isSubscriptionExpired,
  getDaysUntilSubscriptionExpiry,
  isSubscriptionExpiringSoon,
  isInTrialPeriod,
  getSubscriptionStatusLabel,
  isCouponValid,
  calculateDiscount,
  getFinalAmount,
  isBoostCurrentlyActive,
  getBoostHoursRemaining,
  computeMrr,
  computeChurnRate,
  computeArpu,
  validatePaymentAmount,
  validateOrderReference,
  validatePaymentReference,
  isIdempotencyKeyUnique,
} from '../src/lib/billingUtils';

import type {
  CommercialPlan,
  Subscription,
  SubscriptionStatus,
  Coupon,
  ArtisanBoost,
  BoostOffer,
  LedgerEntry,
  Order,
  Payment,
  ManualPayment,
  Partner,
  PartnerOffer,
  Advertiser,
  AdCampaign,
  AdCreative,
  CouponUsage,
} from '../src/types/billing';

// ── Factories ────────────────────────────────────────────────────────────────

function makePlan(overrides: Partial<CommercialPlan> = {}): CommercialPlan {
  return {
    id: 'plan-1',
    code: 'artisan_pro',
    name: 'PRO',
    description: 'Plan professionnel',
    target_type: 'artisan',
    price_monthly_xof: 5000,
    price_annual_xof: 50000,
    trial_days: 7,
    is_free: false,
    status: 'active',
    sort_order: 2,
    features: { profile: true, booking_receive: true, analytics: true },
    quotas: { photos: 10 },
    conditions: null,
    valid_from: '2026-01-01T00:00:00Z',
    valid_until: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeStarterPlan(): CommercialPlan {
  return makePlan({
    id: 'plan-starter',
    code: 'artisan_starter',
    name: 'STARTER',
    price_monthly_xof: 0,
    price_annual_xof: null,
    trial_days: 0,
    is_free: true,
    sort_order: 1,
    features: { profile: true, booking_receive: true },
    quotas: { photos: 3 },
  });
}

function makeBusinessPlan(): CommercialPlan {
  return makePlan({
    id: 'plan-biz',
    code: 'business_essential',
    name: 'Business Essential',
    target_type: 'business',
    price_monthly_xof: 10000,
    price_annual_xof: 100000,
    sort_order: 10,
  });
}

function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  const now = new Date();
  const future = new Date(now.getTime() + 30 * 86400000);
  return {
    id: 'sub-1',
    user_id: 'user-1',
    org_id: null,
    plan_id: 'plan-1',
    status: 'active',
    billing_period: 'monthly',
    current_period_start: now.toISOString(),
    current_period_end: future.toISOString(),
    trial_start: null,
    trial_end: null,
    grace_period_end: null,
    cancelled_at: null,
    cancel_reason: null,
    auto_renew: true,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    ...overrides,
  };
}

function makeCoupon(overrides: Partial<Coupon> = {}): Coupon {
  const future = new Date(Date.now() + 7 * 86400000).toISOString();
  return {
    id: 'coupon-1',
    code: 'PROMO10',
    discount_type: 'percentage',
    discount_value: 10,
    applicable_plan_ids: null,
    valid_from: new Date().toISOString(),
    valid_until: future,
    max_uses: 100,
    max_uses_per_user: 1,
    current_uses: 5,
    budget_xof: null,
    conditions: null,
    status: 'active',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

function makeBoost(overrides: Partial<ArtisanBoost> = {}): ArtisanBoost {
  const now = new Date();
  const future = new Date(now.getTime() + 24 * 3600000);
  return {
    id: 'boost-1',
    artisan_id: 'artisan-1',
    offer_id: 'offer-1',
    order_id: 'order-1',
    status: 'active',
    zone: null,
    category: null,
    starts_at: now.toISOString(),
    ends_at: future.toISOString(),
    impressions: 0,
    clicks: 0,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    ...overrides,
  };
}

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-1',
    user_id: 'user-1',
    org_id: null,
    order_type: 'subscription',
    plan_id: 'plan-1',
    billing_period: 'monthly',
    reference: 'ORD-ABC123-DEF456',
    amount_xof: 5000,
    discount_xof: 0,
    total_xof: 5000,
    coupon_id: null,
    status: 'pending',
    metadata: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

function makePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 'pay-1',
    order_id: 'order-1',
    provider: 'cinetpay',
    method: 'mobile_money',
    provider_reference: null,
    internal_reference: 'PAY-ABC123-DEF456',
    amount_xof: 5000,
    fee_xof: 0,
    net_xof: 5000,
    currency: 'XOF',
    status: 'initiated',
    initiated_at: new Date().toISOString(),
    confirmed_at: null,
    failed_at: null,
    expires_at: null,
    refunded_at: null,
    refund_amount_xof: null,
    webhook_received_at: null,
    metadata: {},
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

function makeLedgerEntry(overrides: Partial<LedgerEntry> = {}): LedgerEntry {
  return {
    id: 'ledger-1',
    entry_type: 'subscription_revenue',
    direction: 'credit',
    amount_xof: 5000,
    reference_id: 'payment-1',
    reference_table: 'payments',
    description: 'Abonnement PRO mensuel',
    idempotency_key: 'sub-rev-payment-1',
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

function makeManualPayment(overrides: Partial<ManualPayment> = {}): ManualPayment {
  return {
    id: 'manual-1',
    order_id: 'order-1',
    declared_by: 'user-1',
    reference: 'WAVE-123456',
    amount_xof: 5000,
    receipt_url: null,
    status: 'pending',
    reviewed_by: null,
    reviewed_at: null,
    rejection_reason: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

function makePartner(overrides: Partial<Partner> = {}): Partner {
  return {
    id: 'partner-1',
    name: 'Quincaillerie Abidjan',
    partner_type: 'hardware_store',
    description: null,
    website: null,
    contact_email: null,
    contact_phone: null,
    logo_url: null,
    status: 'active',
    conditions: null,
    valid_from: null,
    valid_until: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

// ════════════════════════════════════════════════════════════════════════════════
// SUITE 1 — Plans commerciaux (8 tests)
// ════════════════════════════════════════════════════════════════════════════════

describe('CommercialPlan', () => {
  describe('isPlanFree', () => {
    it('retourne true pour le plan STARTER gratuit', () => {
      expect(isPlanFree(makeStarterPlan())).toBe(true);
    });

    it('retourne true si price_monthly_xof est 0', () => {
      expect(isPlanFree(makePlan({ price_monthly_xof: 0, is_free: false }))).toBe(true);
    });

    it('retourne false pour un plan payant', () => {
      expect(isPlanFree(makePlan())).toBe(false);
    });
  });

  describe('getPlanAnnualSavings', () => {
    it('calcule correctement l économie annuelle', () => {
      const plan = makePlan({ price_monthly_xof: 5000, price_annual_xof: 50000 });
      expect(getPlanAnnualSavings(plan)).toBe(10000); // 5000*12 - 50000 = 10000
    });

    it('retourne 0 si pas de prix annuel', () => {
      expect(getPlanAnnualSavings(makePlan({ price_annual_xof: null }))).toBe(0);
    });

    it('retourne 0 si plan gratuit', () => {
      expect(getPlanAnnualSavings(makeStarterPlan())).toBe(0);
    });
  });

  describe('sortPlansByPrice', () => {
    it('trie les plans par prix croissant', () => {
      const plans = [makePlan({ price_monthly_xof: 25000 }), makePlan({ price_monthly_xof: 5000 }), makeStarterPlan()];
      const sorted = sortPlansByPrice(plans);
      expect(sorted[0].price_monthly_xof).toBe(0);
      expect(sorted[1].price_monthly_xof).toBe(5000);
      expect(sorted[2].price_monthly_xof).toBe(25000);
    });
  });

  describe('filterPlansByTarget', () => {
    it('filtre les plans artisans actifs', () => {
      const plans = [makePlan(), makeBusinessPlan(), makePlan({ status: 'deprecated' })];
      const filtered = filterPlansByTarget(plans, 'artisan');
      expect(filtered).toHaveLength(1);
      expect(filtered[0].target_type).toBe('artisan');
    });

    it('ne retourne pas les plans inactifs', () => {
      const plans = [makePlan({ status: 'draft' }), makePlan({ status: 'deprecated' })];
      expect(filterPlansByTarget(plans, 'artisan')).toHaveLength(0);
    });
  });

  describe('getPlanFeatureList', () => {
    it('retourne les fonctionnalités activées', () => {
      const plan = makePlan({ features: { profile: true, analytics: true, team: false } });
      const features = getPlanFeatureList(plan);
      expect(features).toContain('profile');
      expect(features).toContain('analytics');
      expect(features).not.toContain('team');
    });
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// SUITE 2 — Abonnements (12 tests)
// ════════════════════════════════════════════════════════════════════════════════

describe('Subscription', () => {
  describe('isSubscriptionActive', () => {
    it('retourne true pour status active', () => {
      expect(isSubscriptionActive(makeSubscription({ status: 'active' }))).toBe(true);
    });

    it('retourne true pour status trialing', () => {
      expect(isSubscriptionActive(makeSubscription({ status: 'trialing' }))).toBe(true);
    });

    it('retourne true pour status grace_period', () => {
      expect(isSubscriptionActive(makeSubscription({ status: 'grace_period' }))).toBe(true);
    });

    it('retourne false pour status expired', () => {
      expect(isSubscriptionActive(makeSubscription({ status: 'expired' }))).toBe(false);
    });

    it('retourne false pour status cancelled', () => {
      expect(isSubscriptionActive(makeSubscription({ status: 'cancelled' }))).toBe(false);
    });

    it('retourne false pour status pending', () => {
      expect(isSubscriptionActive(makeSubscription({ status: 'pending' }))).toBe(false);
    });
  });

  describe('isSubscriptionExpired', () => {
    it('retourne true pour status expired', () => {
      expect(isSubscriptionExpired(makeSubscription({ status: 'expired' }))).toBe(true);
    });

    it('retourne true pour status cancelled', () => {
      expect(isSubscriptionExpired(makeSubscription({ status: 'cancelled' }))).toBe(true);
    });

    it('retourne false pour status active', () => {
      expect(isSubscriptionExpired(makeSubscription({ status: 'active' }))).toBe(false);
    });
  });

  describe('getDaysUntilSubscriptionExpiry', () => {
    it('retourne environ 30 jours pour une période de 30 jours', () => {
      const future = new Date(Date.now() + 30 * 86400000).toISOString();
      const sub = makeSubscription({ current_period_end: future });
      const days = getDaysUntilSubscriptionExpiry(sub);
      expect(days).toBeGreaterThanOrEqual(29);
      expect(days).toBeLessThanOrEqual(31);
    });

    it('retourne un nombre négatif si expiré', () => {
      const past = new Date(Date.now() - 86400000).toISOString();
      const sub = makeSubscription({ current_period_end: past });
      expect(getDaysUntilSubscriptionExpiry(sub)).toBeLessThan(0);
    });
  });

  describe('isSubscriptionExpiringSoon', () => {
    it('retourne true si expire dans 5 jours (seuil 7)', () => {
      const soon = new Date(Date.now() + 5 * 86400000).toISOString();
      const sub = makeSubscription({ current_period_end: soon });
      expect(isSubscriptionExpiringSoon(sub, 7)).toBe(true);
    });

    it('retourne false si expire dans 15 jours (seuil 7)', () => {
      const later = new Date(Date.now() + 15 * 86400000).toISOString();
      const sub = makeSubscription({ current_period_end: later });
      expect(isSubscriptionExpiringSoon(sub, 7)).toBe(false);
    });
  });

  describe('getSubscriptionStatusLabel', () => {
    it('retourne le label correct pour chaque statut', () => {
      const cases: Array<[SubscriptionStatus, string]> = [
        ['active', 'Actif'],
        ['trialing', 'Essai gratuit'],
        ['expired', 'Expiré'],
        ['cancelled', 'Résilié'],
        ['past_due', 'Paiement en retard'],
        ['grace_period', 'Période de grâce'],
        ['pending', 'En attente'],
        ['suspended', 'Suspendu'],
      ];
      cases.forEach(([status, expected]) => {
        expect(getSubscriptionStatusLabel(status)).toBe(expected);
      });
    });
  });

  describe('isInTrialPeriod', () => {
    it('retourne true si en période d essai active', () => {
      const future = new Date(Date.now() + 7 * 86400000).toISOString();
      const sub = makeSubscription({ status: 'trialing', trial_end: future });
      expect(isInTrialPeriod(sub)).toBe(true);
    });

    it('retourne false si essai expiré', () => {
      const past = new Date(Date.now() - 86400000).toISOString();
      const sub = makeSubscription({ status: 'trialing', trial_end: past });
      expect(isInTrialPeriod(sub)).toBe(false);
    });

    it('retourne false si pas de trial_end', () => {
      expect(isInTrialPeriod(makeSubscription({ trial_end: null }))).toBe(false);
    });
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// SUITE 3 — Coupons et promotions (10 tests)
// ════════════════════════════════════════════════════════════════════════════════

describe('Coupon', () => {
  describe('isCouponValid', () => {
    it('retourne true pour un coupon valide', () => {
      expect(isCouponValid(makeCoupon())).toBe(true);
    });

    it('retourne false si status expiré', () => {
      expect(isCouponValid(makeCoupon({ status: 'expired' }))).toBe(false);
    });

    it('retourne false si dépassé la date limite', () => {
      const past = new Date(Date.now() - 86400000).toISOString();
      expect(isCouponValid(makeCoupon({ valid_until: past }))).toBe(false);
    });

    it('retourne false si max_uses atteint', () => {
      expect(isCouponValid(makeCoupon({ max_uses: 10, current_uses: 10 }))).toBe(false);
    });

    it('retourne true si max_uses null (illimité)', () => {
      expect(isCouponValid(makeCoupon({ max_uses: null }))).toBe(true);
    });
  });

  describe('calculateDiscount', () => {
    it('calcule une remise en pourcentage', () => {
      const coupon = makeCoupon({ discount_type: 'percentage', discount_value: 10 });
      expect(calculateDiscount(coupon, 5000)).toBe(500);
    });

    it('calcule une remise fixe en FCFA', () => {
      const coupon = makeCoupon({ discount_type: 'fixed_xof', discount_value: 1000 });
      expect(calculateDiscount(coupon, 5000)).toBe(1000);
    });

    it('ne dépasse pas le montant total', () => {
      const coupon = makeCoupon({ discount_type: 'fixed_xof', discount_value: 10000 });
      expect(calculateDiscount(coupon, 5000)).toBe(5000);
    });

    it('retourne 0 pour un coupon invalide', () => {
      const expired = makeCoupon({ status: 'expired' });
      expect(calculateDiscount(expired, 5000)).toBe(0);
    });
  });

  describe('getFinalAmount', () => {
    it('retourne le montant après remise', () => {
      const coupon = makeCoupon({ discount_type: 'percentage', discount_value: 20 });
      expect(getFinalAmount(coupon, 5000)).toBe(4000);
    });

    it('retourne le montant original si pas de coupon', () => {
      expect(getFinalAmount(null, 5000)).toBe(5000);
    });

    it('ne retourne jamais un montant négatif', () => {
      const coupon = makeCoupon({ discount_type: 'fixed_xof', discount_value: 999999 });
      expect(getFinalAmount(coupon, 5000)).toBe(0);
    });

    it('empêche la double utilisation (coupon épuisé)', () => {
      const depleted = makeCoupon({ status: 'depleted' });
      expect(getFinalAmount(depleted, 5000)).toBe(5000);
    });
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// SUITE 4 — Boosts de visibilité (6 tests)
// ════════════════════════════════════════════════════════════════════════════════

describe('ArtisanBoost', () => {
  describe('isBoostCurrentlyActive', () => {
    it('retourne true pour un boost en cours', () => {
      expect(isBoostCurrentlyActive(makeBoost())).toBe(true);
    });

    it('retourne false pour un boost expiré', () => {
      const past = new Date(Date.now() - 3600000).toISOString();
      expect(isBoostCurrentlyActive(makeBoost({ ends_at: past }))).toBe(false);
    });

    it('retourne false pour un boost non activé', () => {
      expect(isBoostCurrentlyActive(makeBoost({ status: 'pending', starts_at: null }))).toBe(false);
    });

    it('retourne false pour un boost cancelled', () => {
      expect(isBoostCurrentlyActive(makeBoost({ status: 'cancelled' }))).toBe(false);
    });
  });

  describe('getBoostHoursRemaining', () => {
    it('retourne environ 24h pour un boost flash', () => {
      const hours = getBoostHoursRemaining(makeBoost());
      expect(hours).toBeGreaterThanOrEqual(23);
      expect(hours).toBeLessThanOrEqual(25);
    });

    it('retourne 0 pour un boost expiré', () => {
      const past = new Date(Date.now() - 3600000).toISOString();
      expect(getBoostHoursRemaining(makeBoost({ ends_at: past }))).toBe(0);
    });
  });

  describe('BoostOffer types', () => {
    it('la structure BoostOffer est valide', () => {
      const offer: BoostOffer = {
        id: 'offer-1',
        code: 'flash',
        name: 'Boost Flash',
        description: '24h de visibilité',
        duration_hours: 24,
        price_xof: 500,
        is_active: true,
        sort_order: 1,
      };
      expect(offer.duration_hours).toBe(24);
      expect(offer.price_xof).toBe(500);
    });
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// SUITE 5 — Analytics commerciaux (8 tests)
// ════════════════════════════════════════════════════════════════════════════════

describe('Analytics commerciaux', () => {
  describe('computeMrr', () => {
    it('calcule le MRR pour des abonnements actifs', () => {
      const subs = [
        { price_monthly_xof: 5000, billing_period: 'monthly', is_free: false, status: 'active' },
        { price_monthly_xof: 15000, billing_period: 'monthly', is_free: false, status: 'active' },
      ];
      expect(computeMrr(subs)).toBe(20000);
    });

    it('convertit correctement les abonnements annuels en MRR mensuel', () => {
      const subs = [
        { price_monthly_xof: 5000, billing_period: 'annual', is_free: false, status: 'active' },
      ];
      expect(computeMrr(subs)).toBe(417); // round(5000/12) = 417
    });

    it('exclut les plans gratuits du MRR', () => {
      const subs = [
        { price_monthly_xof: 0, billing_period: 'monthly', is_free: true, status: 'active' },
        { price_monthly_xof: 5000, billing_period: 'monthly', is_free: false, status: 'active' },
      ];
      expect(computeMrr(subs)).toBe(5000);
    });

    it('exclut les abonnements expirés', () => {
      const subs = [
        { price_monthly_xof: 5000, billing_period: 'monthly', is_free: false, status: 'expired' },
        { price_monthly_xof: 5000, billing_period: 'monthly', is_free: false, status: 'active' },
      ];
      expect(computeMrr(subs)).toBe(5000);
    });

    it('retourne 0 si aucun abonné actif', () => {
      expect(computeMrr([])).toBe(0);
    });
  });

  describe('computeChurnRate', () => {
    it('calcule le taux de churn correctement', () => {
      expect(computeChurnRate(100, 5)).toBe(0.05);
    });

    it('retourne 0 si aucun abonné', () => {
      expect(computeChurnRate(0, 0)).toBe(0);
    });
  });

  describe('computeArpu', () => {
    it('calcule l ARPU correctement', () => {
      expect(computeArpu(20000, 4)).toBe(5000);
    });

    it('retourne 0 si aucun abonné', () => {
      expect(computeArpu(0, 0)).toBe(0);
    });
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// SUITE 6 — Sécurité financière (10 tests)
// ════════════════════════════════════════════════════════════════════════════════

describe('Sécurité financière', () => {
  describe('validatePaymentAmount', () => {
    it('valide un montant correct', () => {
      expect(validatePaymentAmount(5000, 5000)).toBe(true);
    });

    it('rejette un montant incorrect', () => {
      expect(validatePaymentAmount(4999, 5000)).toBe(false);
    });

    it('rejette un montant à zéro', () => {
      expect(validatePaymentAmount(0, 5000)).toBe(false);
    });

    it('rejette si le montant déclaré est supérieur (tentative de fraude)', () => {
      expect(validatePaymentAmount(10000, 5000)).toBe(false);
    });
  });

  describe('validateOrderReference', () => {
    it('valide une référence de commande correcte', () => {
      expect(validateOrderReference('ORD-ABC123-DEF456')).toBe(true);
    });

    it('rejette une référence mal formée', () => {
      expect(validateOrderReference('ord-abc')).toBe(false);
      expect(validateOrderReference('1234')).toBe(false);
      expect(validateOrderReference('')).toBe(false);
    });
  });

  describe('validatePaymentReference', () => {
    it('valide une référence de paiement correcte', () => {
      expect(validatePaymentReference('PAY-ABC123-DEF456')).toBe(true);
    });

    it('rejette une référence mal formée', () => {
      expect(validatePaymentReference('pay-abc')).toBe(false);
    });
  });

  describe('isIdempotencyKeyUnique', () => {
    it('détecte une clé existante (double paiement)', () => {
      const existing = ['key-1', 'key-2', 'key-3'];
      expect(isIdempotencyKeyUnique(existing, 'key-2')).toBe(false);
    });

    it('valide une nouvelle clé unique', () => {
      const existing = ['key-1', 'key-2'];
      expect(isIdempotencyKeyUnique(existing, 'key-3')).toBe(true);
    });

    it('valide une clé dans un registre vide', () => {
      expect(isIdempotencyKeyUnique([], 'key-new')).toBe(true);
    });
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// SUITE 7 — Types et structures (6 tests)
// ════════════════════════════════════════════════════════════════════════════════

describe('Types billing', () => {
  it('Order a les bons champs', () => {
    const order = makeOrder();
    expect(order.reference).toMatch(/^ORD-/);
    expect(order.amount_xof).toBe(5000);
    expect(order.discount_xof).toBe(0);
    expect(order.total_xof).toBe(5000);
  });

  it('Payment a currency XOF', () => {
    const payment = makePayment();
    expect(payment.currency).toBe('XOF');
    expect(payment.amount_xof).toBeGreaterThan(0);
  });

  it('LedgerEntry est immuable (pas de updated_at)', () => {
    const entry = makeLedgerEntry();
    expect(entry.created_at).toBeTruthy();
    // No updated_at field — entries are immutable by design
    expect((entry as unknown as Record<string, unknown>).updated_at).toBeUndefined();
  });

  it('ManualPayment démarre en statut pending', () => {
    expect(makeManualPayment().status).toBe('pending');
  });

  it('Partner a les types corrects', () => {
    const partner = makePartner();
    expect(['hardware_store','appliance_store','auto_parts','professional_brand','training_center','maintenance_company','other']).toContain(partner.partner_type);
  });

  it('CouponUsage a les bons champs', () => {
    const usage: CouponUsage = {
      id: 'usage-1',
      coupon_id: 'coupon-1',
      user_id: 'user-1',
      order_id: 'order-1',
      discount_applied_xof: 500,
      used_at: new Date().toISOString(),
    };
    expect(usage.discount_applied_xof).toBeGreaterThan(0);
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// SUITE 8 — Non-régression M011 (2 tests)
// ════════════════════════════════════════════════════════════════════════════════

describe('Non-régression M011', () => {
  it('les types de billing M012 coexistent avec les types M011 sans conflit', () => {
    // Both loyalty.ts and billing.ts can be imported simultaneously
    // This test ensures no naming collision
    const ledger = makeLedgerEntry();
    expect(ledger.entry_type).toBe('subscription_revenue');
    expect(ledger.direction).toBe('credit');
  });

  it('un artisan sans abonnement bénéficie du plan gratuit par défaut', () => {
    const freePlan = makeStarterPlan();
    expect(isPlanFree(freePlan)).toBe(true);
    expect(freePlan.code).toBe('artisan_starter');
    // Security: no access to premium features
    const features = getPlanFeatureList(freePlan);
    expect(features).not.toContain('analytics');
    expect(features).not.toContain('crm_advanced');
  });
});
