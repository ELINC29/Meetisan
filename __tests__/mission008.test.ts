/**
 * Tests Mission 008 — Réservations, devis, interventions et suivi
 * 36 tests couvrant : types/constantes, machine à états, calcul devis, RBAC bookings
 */

// Mocks Supabase pour les modules qui en dépendent (fonctions pures uniquement testées ici)
jest.mock("../src/lib/supabase", () => ({
  supabase: {
    from: jest.fn(() => ({ select: jest.fn(), insert: jest.fn(), update: jest.fn() })),
  },
}));

import {
  BOOKING_STATUS_LABELS,
  BOOKING_TYPE_LABELS,
  URGENCY_LABELS,
  PAYMENT_METHOD_LABELS,
} from "../src/types/booking";
import type { BookingStatus, BookingType, UrgencyLevel } from "../src/types/booking";

import {
  canTransition,
  getAllowedTransitions,
  requiresReason,
  TRANSITION_LABELS,
} from "../src/lib/stateMachine";

import { calculateQuoteTotals } from "../src/lib/quotes";

import {
  ROLE_PERMISSIONS,
  hasPermission,
} from "../admin/src/lib/rbac";

// ============================================================
// BLOC 1 — Types et constantes de réservation (10 tests)
// ============================================================

describe("Mission 008 — Types et constantes", () => {
  const ALL_STATUSES: BookingStatus[] = [
    "draft", "pending", "accepted", "rejected",
    "quote_pending", "quote_sent", "quote_accepted",
    "scheduled", "on_the_way", "arrived", "in_progress",
    "completion_pending", "completed", "cancelled", "disputed", "closed",
  ];

  test("M008-01 — BOOKING_STATUS_LABELS couvre les 16 statuts", () => {
    for (const status of ALL_STATUSES) {
      expect(BOOKING_STATUS_LABELS[status]).toBeDefined();
      expect(typeof BOOKING_STATUS_LABELS[status]).toBe("string");
      expect(BOOKING_STATUS_LABELS[status].length).toBeGreaterThan(0);
    }
  });

  test("M008-02 — Statut 'draft' est libellé 'Brouillon'", () => {
    expect(BOOKING_STATUS_LABELS["draft"]).toBe("Brouillon");
  });

  test("M008-03 — Statut 'completed' est libellé", () => {
    expect(BOOKING_STATUS_LABELS["completed"]).toBeTruthy();
  });

  test("M008-04 — Statut 'disputed' est libellé", () => {
    expect(BOOKING_STATUS_LABELS["disputed"]).toBeTruthy();
  });

  test("M008-05 — BOOKING_TYPE_LABELS couvre les types principaux", () => {
    const types: BookingType[] = ["standard", "express", "devis"];
    for (const t of types) {
      expect(BOOKING_TYPE_LABELS[t]).toBeDefined();
      expect(typeof BOOKING_TYPE_LABELS[t]).toBe("string");
    }
  });

  test("M008-06 — URGENCY_LABELS couvre toutes les urgences", () => {
    const levels: UrgencyLevel[] = ["normal", "urgent", "very_urgent"];
    for (const l of levels) {
      expect(URGENCY_LABELS[l]).toBeDefined();
      expect(typeof URGENCY_LABELS[l]).toBe("string");
    }
  });

  test("M008-07 — URGENCY_LABELS 'very_urgent' est distinct de 'urgent'", () => {
    expect(URGENCY_LABELS["very_urgent"]).not.toBe(URGENCY_LABELS["urgent"]);
  });

  test("M008-08 — PAYMENT_METHOD_LABELS couvre au moins 3 méthodes", () => {
    const methods = Object.keys(PAYMENT_METHOD_LABELS);
    expect(methods.length).toBeGreaterThanOrEqual(3);
    for (const m of methods) {
      expect(typeof PAYMENT_METHOD_LABELS[m]).toBe("string");
      expect(PAYMENT_METHOD_LABELS[m].length).toBeGreaterThan(0);
    }
  });

  test("M008-09 — 'cash' est une méthode de paiement reconnue", () => {
    expect(PAYMENT_METHOD_LABELS["cash"]).toBeTruthy();
  });

  test("M008-10 — TRANSITION_LABELS est un objet non vide", () => {
    expect(typeof TRANSITION_LABELS).toBe("object");
    expect(Object.keys(TRANSITION_LABELS).length).toBeGreaterThan(0);
  });
});

// ============================================================
// BLOC 2 — Machine à états (12 tests)
// ============================================================

describe("Mission 008 — Machine à états des réservations", () => {

  // --- Transitions valides pour l'artisan ---

  test("M008-11 — pending→accepted autorisé pour l'artisan", () => {
    expect(canTransition("pending", "accepted", "artisan")).toBe(true);
  });

  test("M008-12 — pending→rejected autorisé pour l'artisan", () => {
    expect(canTransition("pending", "rejected", "artisan")).toBe(true);
  });

  test("M008-13 — accepted→quote_pending autorisé pour l'artisan", () => {
    expect(canTransition("accepted", "quote_pending", "artisan")).toBe(true);
  });

  test("M008-14 — in_progress→completion_pending autorisé pour l'artisan", () => {
    expect(canTransition("in_progress", "completion_pending", "artisan")).toBe(true);
  });

  test("M008-15 — completion_pending→completed autorisé pour le client", () => {
    expect(canTransition("completion_pending", "completed", "client")).toBe(true);
  });

  // --- Transitions interdites ---

  test("M008-16 — in_progress→completion_pending interdit pour le client (artisan seulement)", () => {
    expect(canTransition("in_progress", "completion_pending", "client")).toBe(false);
  });

  test("M008-17 — pending→completed interdit (saut d'étapes)", () => {
    expect(canTransition("pending", "completed", "artisan")).toBe(false);
    expect(canTransition("pending", "completed", "client")).toBe(false);
  });

  test("M008-18 — completed→pending interdit (retour arrière)", () => {
    expect(canTransition("completed", "pending", "artisan")).toBe(false);
    expect(canTransition("completed", "pending", "client")).toBe(false);
  });

  test("M008-19 — closed→n'importe quel statut interdit", () => {
    const targets: BookingStatus[] = ["pending", "accepted", "in_progress", "cancelled"];
    for (const to of targets) {
      expect(canTransition("closed", to, "artisan")).toBe(false);
      expect(canTransition("closed", to, "client")).toBe(false);
    }
  });

  // --- getAllowedTransitions ---

  test("M008-20 — getAllowedTransitions(pending, artisan) contient accepted et rejected", () => {
    const allowed = getAllowedTransitions("pending", "artisan");
    expect(allowed).toContain("accepted");
    expect(allowed).toContain("rejected");
  });

  test("M008-21 — getAllowedTransitions(completed, artisan) est vide ou ne contient pas pending", () => {
    const allowed = getAllowedTransitions("completed", "artisan");
    expect(allowed).not.toContain("pending");
  });

  // --- requiresReason ---

  test("M008-22 — requiresReason est vrai pour les transitions d'annulation/rejet", () => {
    expect(requiresReason("pending", "rejected")).toBe(true);
    expect(requiresReason("accepted", "cancelled")).toBe(true);
    expect(requiresReason("in_progress", "disputed")).toBe(true);
  });

  test("M008-23 — requiresReason est faux pour les transitions normales", () => {
    expect(requiresReason("pending", "accepted")).toBe(false);
    expect(requiresReason("in_progress", "completion_pending")).toBe(false);
  });
});

// ============================================================
// BLOC 3 — Calcul des totaux de devis (8 tests)
// ============================================================

describe("Mission 008 — Calcul des totaux de devis", () => {

  // calculateQuoteTotals(items: { item_type, total_price_fcfa }[], discount: number)

  test("M008-24 — Total avec items vides = 0", () => {
    const result = calculateQuoteTotals([], 0);
    expect(result.subtotal).toBe(0);
    expect(result.total).toBe(0);
  });

  test("M008-25 — Item main d'œuvre sans remise", () => {
    const items = [{ item_type: "labor" as const, total_price_fcfa: 30000 }];
    const result = calculateQuoteTotals(items, 0);
    expect(result.subtotalLabor).toBe(30000);
    expect(result.subtotal).toBe(30000);
    expect(result.total).toBe(30000);
  });

  test("M008-26 — Items mixtes (labor + material) sans remise", () => {
    const items = [
      { item_type: "labor" as const, total_price_fcfa: 10000 },
      { item_type: "material" as const, total_price_fcfa: 15000 },
    ];
    const result = calculateQuoteTotals(items, 0);
    expect(result.subtotalLabor).toBe(10000);
    expect(result.subtotalMaterial).toBe(15000);
    expect(result.subtotal).toBe(25000);
    expect(result.total).toBe(25000);
  });

  test("M008-27 — Remise appliquée correctement", () => {
    const items = [{ item_type: "labor" as const, total_price_fcfa: 100000 }];
    const result = calculateQuoteTotals(items, 10000);
    expect(result.subtotal).toBe(100000);
    expect(result.total).toBe(90000);
  });

  test("M008-28 — Remise ne rend pas le total négatif (Math.max protection)", () => {
    const items = [{ item_type: "labor" as const, total_price_fcfa: 5000 }];
    const result = calculateQuoteTotals(items, 10000);
    expect(result.total).toBeGreaterThanOrEqual(0);
    expect(result.total).toBe(0);
  });

  test("M008-29 — Item à prix zéro est accepté", () => {
    const items = [{ item_type: "travel" as const, total_price_fcfa: 0 }];
    const result = calculateQuoteTotals(items, 0);
    expect(result.subtotal).toBe(0);
    expect(result.total).toBe(0);
  });

  test("M008-30 — Sous-totaux par type sont correctement séparés", () => {
    const items = [
      { item_type: "labor" as const, total_price_fcfa: 50000 },
      { item_type: "material" as const, total_price_fcfa: 20000 },
      { item_type: "travel" as const, total_price_fcfa: 5000 },
      { item_type: "other" as const, total_price_fcfa: 3000 },
    ];
    const result = calculateQuoteTotals(items, 0);
    expect(result.subtotalLabor).toBe(50000);
    expect(result.subtotalMaterial).toBe(20000);
    expect(result.subtotalTravel).toBe(5000);
    expect(result.subtotalOther).toBe(3000);
    expect(result.subtotal).toBe(78000);
  });

  test("M008-31 — Total = subtotal - discount", () => {
    const items = [
      { item_type: "labor" as const, total_price_fcfa: 100000 },
      { item_type: "material" as const, total_price_fcfa: 20000 },
    ];
    const result = calculateQuoteTotals(items, 15000);
    expect(result.subtotal).toBe(120000);
    expect(result.total).toBe(105000);
  });
});

// ============================================================
// BLOC 4 — RBAC : permission bookings.read (8 tests)
// ============================================================

describe("Mission 008 — RBAC bookings.read", () => {

  test("M008-32 — super_admin a bookings.read", () => {
    expect(hasPermission("super_admin", [], "bookings.read")).toBe(true);
  });

  test("M008-33 — admin_ops a bookings.read", () => {
    expect(hasPermission("admin_ops", [], "bookings.read")).toBe(true);
  });

  test("M008-34 — mod_agent a bookings.read", () => {
    expect(hasPermission("mod_agent", [], "bookings.read")).toBe(true);
  });

  test("M008-35 — support_agent a bookings.read", () => {
    expect(hasPermission("support_agent", [], "bookings.read")).toBe(true);
  });

  test("M008-36 — finance_manager a bookings.read", () => {
    expect(hasPermission("finance_manager", [], "bookings.read")).toBe(true);
  });

  test("M008-37 — analyst a bookings.read", () => {
    expect(hasPermission("analyst", [], "bookings.read")).toBe(true);
  });

  test("M008-38 — cert_agent n'a PAS bookings.read (pas concerné par les réservations)", () => {
    expect(hasPermission("cert_agent", [], "bookings.read")).toBe(false);
  });

  test("M008-39 — super_admin a bookings.manage", () => {
    expect(hasPermission("super_admin", [], "bookings.manage")).toBe(true);
  });

  // Test bonus : extra permissions accordent l'accès
  test("M008-40 — cert_agent avec extra permission bookings.read y a accès", () => {
    expect(hasPermission("cert_agent", ["bookings.read"], "bookings.read")).toBe(true);
  });

  // Vérification ROLE_PERMISSIONS contient bien le nouveau type
  test("M008-41 — ROLE_PERMISSIONS de super_admin contient bookings.read et bookings.manage", () => {
    const perms = ROLE_PERMISSIONS["super_admin"];
    expect(perms).toContain("bookings.read");
    expect(perms).toContain("bookings.manage");
  });

  test("M008-42 — ROLE_PERMISSIONS de analyst contient bookings.read mais pas bookings.manage", () => {
    const perms = ROLE_PERMISSIONS["analyst"];
    expect(perms).toContain("bookings.read");
    expect(perms).not.toContain("bookings.manage");
  });
});
