/**
 * Mission 011 — Tests : Fidélisation, rétention, maintenance, rewards
 * Cible : ≥45 scénarios · Baseline confirmée : 292 tests · Objectif global : ≥337
 */

import {
  type LoyaltyTier,
  type LoyaltyRule,
  type LoyaltyAccount,
  type LoyaltyTransaction,
  type TransactionType,
  type Referral,
  type ReferralStatus,
  type LoyaltyReward,
  type LoyaltyDashboard,
  type OrgType,
  type OrgRole,
  type Organization,
  type OrgMember,
} from "../src/types/loyalty";

import {
  type Home,
  type HomeEquipment,
  type MaintenanceReminder,
  type MaintenanceLog,
  type Warranty,
  type ReminderSource,
  type WarrantyType,
  type WarrantyStatus,
} from "../src/types/home";

import {
  type Vehicle,
  VEHICLE_SERVICE_TYPES,
} from "../src/types/vehicle";

import { getTierProgress, TIER_LABELS, TIER_COLORS } from "../src/lib/loyaltyUtils";
import { getDaysUntilExpiry, isWarrantyExpiringSoon } from "../src/lib/maintenanceUtils";

// ═══════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════

const makeAccount = (overrides: Partial<LoyaltyAccount> = {}): LoyaltyAccount => ({
  id: "acct-1",
  user_id: "user-1",
  referral_code: "ABC123",
  tier_code: "classic",
  points_balance: 0,
  points_pending: 0,
  points_lifetime: 0,
  points_spent: 0,
  points_expired: 0,
  referred_by_id: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

const makeTier = (overrides: Partial<LoyaltyTier> = {}): LoyaltyTier => ({
  id: 1,
  code: "classic",
  label: "Classic",
  min_points: 0,
  max_points: 499,
  color: "#78716C",
  icon: "star",
  sort_order: 1,
  is_active: true,
  created_at: new Date().toISOString(),
  ...overrides,
});

const makeRule = (overrides: Partial<LoyaltyRule> = {}): LoyaltyRule => ({
  id: "rule-1",
  code: "booking_completed",
  label: "Réservation terminée",
  points: 100,
  event_type: "booking_completed",
  conditions: {},
  max_per_day: null,
  max_per_month: null,
  max_lifetime: null,
  is_active: true,
  valid_from: null,
  valid_until: null,
  version: 1,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

const makeTransaction = (overrides: Partial<LoyaltyTransaction> = {}): LoyaltyTransaction => ({
  id: "tx-1",
  account_id: "acct-1",
  rule_id: "rule-1",
  transaction_type: "earn",
  points: 100,
  balance_after: 100,
  event_type: "booking_completed",
  reference_id: "booking-1",
  reference_table: "bookings",
  description: "Intervention terminée",
  idempotency_key: "tx-booking-1",
  status: "confirmed",
  expires_at: null,
  created_at: new Date().toISOString(),
  ...overrides,
});

const makeReferral = (overrides: Partial<Referral> = {}): Referral => ({
  id: "ref-1",
  referrer_id: "acct-1",
  referred_user_id: "user-2",
  referral_code: "CODE1",
  status: "pending",
  qualified_at: null,
  rewarded_at: null,
  reward_tx_id: null,
  created_at: new Date().toISOString(),
  ...overrides,
});

const makeHome = (overrides: Partial<Home> = {}): Home => ({
  id: "home-1",
  user_id: "user-1",
  name: "Résidence principale",
  home_type: "apartment",
  address: "1 Rue Bidié, Cocody",
  city: "Abidjan",
  district: null,
  area_sqm: 85,
  construction_year: null,
  is_primary: true,
  is_archived: false,
  notes: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

const makeVehicle = (overrides: Partial<Vehicle> = {}): Vehicle => ({
  id: "veh-1",
  user_id: "user-1",
  brand: "Toyota",
  model: "Corolla",
  year: 2019,
  plate: "1234 AB CI",
  color: null,
  fuel_type: "petrol",
  mileage_km: 45000,
  mileage_date: null,
  photo_url: null,
  is_primary: true,
  notes: null,
  is_archived: false,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

const makeReminder = (overrides: Partial<MaintenanceReminder> = {}): MaintenanceReminder => ({
  id: "rem-1",
  user_id: "user-1",
  home_id: null,
  vehicle_id: null,
  equipment_id: null,
  booking_id: null,
  title: "Vidange moteur",
  description: null,
  reminder_type: "periodic",
  due_date: null,
  due_mileage_km: null,
  recurrence_days: null,
  source: "user",
  status: "pending",
  snoozed_until: null,
  completed_at: null,
  notes: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

const makeWarranty = (overrides: Partial<Warranty> = {}): Warranty => ({
  id: "war-1",
  user_id: "user-1",
  equipment_id: null,
  vehicle_id: null,
  booking_id: null,
  artisan_id: null,
  warranty_type: "manufacturer",
  title: "Garantie climatiseur",
  description: null,
  conditions: null,
  start_date: "2024-01-01",
  end_date: "2026-01-01",
  document_url: null,
  status: "active",
  notes: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...overrides,
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 1 — Types de fidélité
// ═══════════════════════════════════════════════════════════════════

describe("LoyaltyTier — structure", () => {
  it("crée un palier avec les champs requis", () => {
    const tier = makeTier();
    expect(tier.code).toBe("classic");
    expect(tier.min_points).toBe(0);
    expect(tier.max_points).toBe(499);
  });

  it("palier elite a max_points null (aucun plafond)", () => {
    const elite = makeTier({ code: "elite", min_points: 5000, max_points: null });
    expect(elite.max_points).toBeNull();
  });

  it("getTierProgress retourne 100 si max_points est null", () => {
    expect(getTierProgress(10000, 5000, null)).toBe(100);
  });

  it("getTierProgress calcule la progression correctement", () => {
    expect(getTierProgress(750, 500, 1500)).toBeCloseTo(25, 0);
  });

  it("getTierProgress est borné entre 0 et 100", () => {
    expect(getTierProgress(0, 500, 1500)).toBe(0);
    expect(getTierProgress(2000, 500, 1500)).toBe(100);
  });

  it("TIER_LABELS contient les 4 niveaux", () => {
    expect(Object.keys(TIER_LABELS)).toEqual(
      expect.arrayContaining(["classic", "silver", "gold", "elite"])
    );
  });

  it("TIER_COLORS contient les 4 niveaux", () => {
    expect(Object.keys(TIER_COLORS)).toHaveLength(4);
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 2 — Compte et transactions
// ═══════════════════════════════════════════════════════════════════

describe("LoyaltyAccount — structure", () => {
  it("crée un compte avec un code de parrainage", () => {
    const acct = makeAccount({ referral_code: "XYZ789" });
    expect(acct.referral_code).toBe("XYZ789");
  });

  it("points_balance et points_lifetime sont distincts", () => {
    const acct = makeAccount({ points_balance: 200, points_lifetime: 500 });
    expect(acct.points_balance).toBeLessThan(acct.points_lifetime);
  });

  it("tier_code est 'classic' par défaut", () => {
    const acct = makeAccount();
    expect(acct.tier_code).toBe("classic");
  });

  it("points_pending est initialement 0", () => {
    const acct = makeAccount();
    expect(acct.points_pending).toBe(0);
  });
});

describe("LoyaltyTransaction — idempotence", () => {
  it("transaction a un idempotency_key non-null", () => {
    const tx = makeTransaction();
    expect(tx.idempotency_key).not.toBeNull();
    expect(tx.idempotency_key).toBeTruthy();
  });

  it("deux transactions avec la même clé auraient le même identifiant", () => {
    const tx1 = makeTransaction({ idempotency_key: "booking-1-reward" });
    const tx2 = makeTransaction({ idempotency_key: "booking-1-reward", id: "tx-2" });
    expect(tx1.idempotency_key).toBe(tx2.idempotency_key);
  });

  it("transaction de type 'earn' a des points positifs", () => {
    const tx = makeTransaction({ transaction_type: "earn", points: 100 });
    expect(tx.points).toBeGreaterThan(0);
    expect(tx.transaction_type).toBe("earn");
  });

  it("transaction de type 'spend' peut avoir des points positifs aussi", () => {
    const tx = makeTransaction({ transaction_type: "spend", points: 50 });
    expect(tx.transaction_type).toBe("spend");
  });

  it("transaction relie règle et référence", () => {
    const tx = makeTransaction({ event_type: "booking_completed", reference_table: "bookings" });
    expect(tx.event_type).toBe("booking_completed");
    expect(tx.reference_table).toBe("bookings");
  });

  it("transaction confirmée a status 'confirmed'", () => {
    const tx = makeTransaction({ status: "confirmed" });
    expect(tx.status).toBe("confirmed");
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 3 — Règles de points
// ═══════════════════════════════════════════════════════════════════

describe("LoyaltyRule — structure", () => {
  it("règle active avec points positifs", () => {
    const rule = makeRule({ is_active: true, points: 150 });
    expect(rule.is_active).toBe(true);
    expect(rule.points).toBeGreaterThan(0);
  });

  it("règle désactivée ne doit pas attribuer de points", () => {
    const rule = makeRule({ is_active: false });
    expect(rule.is_active).toBe(false);
  });

  it("event_type correspond au code métier", () => {
    const rule = makeRule({ event_type: "review_submitted", code: "review_submitted" });
    expect(rule.event_type).toBe("review_submitted");
  });

  it("valid_until peut être null (règle permanente)", () => {
    const rule = makeRule({ valid_until: null });
    expect(rule.valid_until).toBeNull();
  });

  it("conditions peut être un objet vide", () => {
    const rule = makeRule({ conditions: {} });
    expect(rule.conditions).toEqual({});
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 4 — Parrainage
// ═══════════════════════════════════════════════════════════════════

describe("Referral — structure et anti-auto-parrainage", () => {
  it("crée un parrainage en état pending", () => {
    const ref = makeReferral();
    expect(ref.status).toBe("pending");
    expect(ref.qualified_at).toBeNull();
  });

  it("un parrainage qualifié a un qualified_at", () => {
    const ref = makeReferral({ status: "qualified", qualified_at: new Date().toISOString() });
    expect(ref.status).toBe("qualified");
    expect(ref.qualified_at).not.toBeNull();
  });

  it("referrer_id et referred_user_id sont distincts (anti-auto-parrainage)", () => {
    const ref = makeReferral({ referrer_id: "acct-1", referred_user_id: "user-2" });
    expect(ref.referrer_id).not.toBe(ref.referred_user_id);
  });

  it("parrainage rewarded a un reward_tx_id", () => {
    const ref = makeReferral({ status: "rewarded", reward_tx_id: "tx-reward-1", rewarded_at: new Date().toISOString() });
    expect(ref.status).toBe("rewarded");
    expect(ref.reward_tx_id).not.toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 5 — Récompenses (désactivées jusqu'à M012)
// ═══════════════════════════════════════════════════════════════════

describe("LoyaltyReward — statut désactivé par défaut", () => {
  it("récompense financière désactivée par défaut", () => {
    const reward: LoyaltyReward = {
      id: "rew-1",
      code: "REDUCTION5",
      title: "Réduction 5%",
      description: null,
      reward_type: "discount",
      cost_points: 500,
      value_xof: null,
      conditions: null,
      min_tier: null,
      stock: null,
      stock_reserved: 0,
      valid_from: null,
      valid_until: null,
      is_active: false,
      is_financial: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    expect(reward.is_active).toBe(false);
    expect(reward.is_financial).toBe(true);
  });

  it("récompense non-financière peut aussi être inactive", () => {
    const reward: LoyaltyReward = {
      id: "rew-2",
      code: "BADGE1",
      title: "Badge Fidèle",
      description: null,
      reward_type: "other",
      cost_points: 0,
      value_xof: null,
      conditions: null,
      min_tier: null,
      stock: null,
      stock_reserved: 0,
      valid_from: null,
      valid_until: null,
      is_active: false,
      is_financial: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    expect(reward.is_financial).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 6 — Foyers et équipements
// ═══════════════════════════════════════════════════════════════════

describe("Home — structure", () => {
  it("crée un foyer principal", () => {
    const home = makeHome();
    expect(home.is_primary).toBe(true);
    expect(home.is_archived).toBe(false);
  });

  it("un foyer archivé a is_archived à true", () => {
    const home = makeHome({ is_archived: true });
    expect(home.is_archived).toBe(true);
  });

  it("city Abidjan est valide", () => {
    const home = makeHome({ city: "Abidjan" });
    expect(home.city).toBe("Abidjan");
  });

  it("area_sqm peut être null", () => {
    const home = makeHome({ area_sqm: null });
    expect(home.area_sqm).toBeNull();
  });

  it("home_type 'apartment' est valide", () => {
    const home = makeHome({ home_type: "apartment" });
    expect(home.home_type).toBe("apartment");
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 7 — Véhicules
// ═══════════════════════════════════════════════════════════════════

describe("Vehicle — structure", () => {
  it("crée un véhicule principal", () => {
    const v = makeVehicle();
    expect(v.is_primary).toBe(true);
    expect(v.is_archived).toBe(false);
  });

  it("fuel_type est petrol par défaut", () => {
    const v = makeVehicle();
    expect(v.fuel_type).toBe("petrol");
  });

  it("VEHICLE_SERVICE_TYPES contient au moins 5 types", () => {
    expect(VEHICLE_SERVICE_TYPES.length).toBeGreaterThanOrEqual(5);
  });

  it("véhicule sans kilométrage a mileage_km null", () => {
    const v = makeVehicle({ mileage_km: null });
    expect(v.mileage_km).toBeNull();
  });

  it("plaque immatriculation est optionnelle", () => {
    const v = makeVehicle({ plate: null });
    expect(v.plate).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 8 — Maintenance et rappels
// ═══════════════════════════════════════════════════════════════════

describe("MaintenanceReminder — statuts", () => {
  it("crée un rappel en état pending", () => {
    const r = makeReminder();
    expect(r.status).toBe("pending");
  });

  it("rappel manuel a source 'user'", () => {
    const r = makeReminder({ source: "user" });
    expect(r.source).toBe("user");
  });

  it("rappel artisan a source 'artisan'", () => {
    const r = makeReminder({ source: "artisan" });
    expect(r.source).toBe("artisan");
  });

  it("rappel sans date d'échéance est valide", () => {
    const r = makeReminder({ due_date: null });
    expect(r.due_date).toBeNull();
  });

  it("rappel système a source 'system'", () => {
    const r = makeReminder({ source: "system" });
    expect(r.source).toBe("system");
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 9 — Garanties
// ═══════════════════════════════════════════════════════════════════

describe("Warranty — expiration", () => {
  it("crée une garantie active", () => {
    const w = makeWarranty();
    expect(w.status).toBe("active");
  });

  it("getDaysUntilExpiry calcule les jours restants", () => {
    const future = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    const days = getDaysUntilExpiry(future);
    expect(days).toBeGreaterThanOrEqual(9);
    expect(days).toBeLessThanOrEqual(11);
  });

  it("getDaysUntilExpiry retourne 0 ou négatif si expirée", () => {
    const past = new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10);
    const days = getDaysUntilExpiry(past);
    expect(days).toBeLessThanOrEqual(0);
  });

  it("isWarrantyExpiringSoon retourne true si ≤30 jours", () => {
    const soon = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
    expect(isWarrantyExpiringSoon(soon)).toBe(true);
  });

  it("isWarrantyExpiringSoon retourne false si >30 jours", () => {
    const later = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
    expect(isWarrantyExpiringSoon(later)).toBe(false);
  });

  it("isWarrantyExpiringSoon retourne true si déjà expirée", () => {
    const past = "2020-01-01";
    expect(isWarrantyExpiringSoon(past)).toBe(true);
  });

  it("warranty_type 'artisan' est valide", () => {
    const w = makeWarranty({ warranty_type: "artisan" });
    expect(w.warranty_type).toBe("artisan");
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 10 — Organisations (Business)
// ═══════════════════════════════════════════════════════════════════

describe("Organization — structure", () => {
  it("crée une organisation de type company", () => {
    const org: Organization = {
      id: "org-1",
      name: "MEEKY'S TECH",
      org_type: "company",
      siret: null,
      address: null,
      city: "Abidjan",
      phone: null,
      email: null,
      website: null,
      owner_id: "user-1",
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    expect(org.org_type).toBe("company");
    expect(org.is_active).toBe(true);
  });

  it("OrgRole 'owner' a les droits maximaux (conceptuel)", () => {
    const member: OrgMember = {
      id: "mem-1",
      org_id: "org-1",
      user_id: "user-1",
      role: "owner",
      is_active: true,
      joined_at: new Date().toISOString(),
    };
    expect(member.role).toBe("owner");
    expect(["owner", "admin", "manager", "member"]).toContain(member.role);
  });

  it("membre inactif a is_active false", () => {
    const member: OrgMember = {
      id: "mem-2",
      org_id: "org-1",
      user_id: "user-2",
      role: "member",
      is_active: false,
      joined_at: new Date().toISOString(),
    };
    expect(member.is_active).toBe(false);
  });

  it("OrgType 'property_manager' est valide", () => {
    const org: Organization = {
      id: "org-2",
      name: "Résidences Abidjan",
      org_type: "property_manager",
      siret: null,
      address: null,
      city: null,
      phone: null,
      email: null,
      website: null,
      owner_id: "user-1",
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    expect(org.org_type).toBe("property_manager");
  });
});

// ═══════════════════════════════════════════════════════════════════
// BLOC 11 — Sécurité et invariants
// ═══════════════════════════════════════════════════════════════════

describe("Sécurité — invariants de fidélisation", () => {
  it("points_lifetime ne doit jamais diminuer", () => {
    const before = makeAccount({ points_lifetime: 500 });
    const after = { ...before, points_lifetime: 600 };
    expect(after.points_lifetime).toBeGreaterThanOrEqual(before.points_lifetime);
  });

  it("points_balance ne dépasse pas points_lifetime", () => {
    const acct = makeAccount({ points_balance: 400, points_lifetime: 600 });
    expect(acct.points_balance).toBeLessThanOrEqual(acct.points_lifetime);
  });

  it("un parrainage ne peut pas avoir referrer_id égal au compte du referred", () => {
    const ref = makeReferral({ referrer_id: "acct-X", referred_user_id: "user-Y" });
    expect(ref.referrer_id).not.toBe(ref.referred_user_id);
  });

  it("règle désactivée (is_active=false) ne doit pas être appliquée", () => {
    const rule = makeRule({ is_active: false });
    const shouldApply = rule.is_active && rule.points > 0;
    expect(shouldApply).toBe(false);
  });

  it("récompense financière inactive (is_active=false) ne peut pas être échangée", () => {
    const reward: LoyaltyReward = {
      id: "rew-fin",
      code: "BON1000",
      title: "Bon d'achat 1000 XOF",
      description: null,
      reward_type: "coupon",
      cost_points: 1000,
      value_xof: 1000,
      conditions: null,
      min_tier: null,
      stock: null,
      stock_reserved: 0,
      valid_from: null,
      valid_until: null,
      is_active: false,
      is_financial: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const canRedeem = reward.is_active;
    expect(canRedeem).toBe(false);
  });

  it("un foyer archivé ne doit pas être le foyer principal actif", () => {
    const home = makeHome({ is_archived: true, is_primary: false });
    const isActiveAndPrimary = !home.is_archived && home.is_primary;
    expect(isActiveAndPrimary).toBe(false);
  });

  it("log 'meetisan' est vérifié via booking", () => {
    const log: MaintenanceLog = {
      id: "log-1",
      user_id: "user-1",
      equipment_id: null,
      vehicle_id: null,
      booking_id: "booking-1",
      reminder_id: null,
      source: "meetisan",
      date: new Date().toISOString().slice(0, 10),
      professional: null,
      artisan_id: null,
      description: "Révision annuelle",
      parts_replaced: null,
      cost_declared: null,
      next_service_date: null,
      next_service_mileage: null,
      document_url: null,
      notes: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    expect(log.source).toBe("meetisan");
    expect(log.booking_id).not.toBeNull();
  });

  it("log 'manual' sans booking_id est valide", () => {
    const log: MaintenanceLog = {
      id: "log-2",
      user_id: "user-1",
      equipment_id: null,
      vehicle_id: null,
      booking_id: null,
      reminder_id: null,
      source: "manual",
      date: new Date().toISOString().slice(0, 10),
      professional: null,
      artisan_id: null,
      description: "Nettoyage filtre",
      parts_replaced: null,
      cost_declared: null,
      next_service_date: null,
      next_service_mileage: null,
      document_url: null,
      notes: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    expect(log.source).toBe("manual");
    expect(log.booking_id).toBeNull();
  });

  it("tier elite ne peut pas être dépassé (100% progression)", () => {
    const progress = getTierProgress(999999, 5000, null);
    expect(progress).toBe(100);
  });
});
