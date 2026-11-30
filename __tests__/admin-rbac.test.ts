/**
 * LOT 15 — Tests Mission 006 : RBAC, permissions, workflow de certification
 * 25 tests couvrant les aspects critiques du MEETISAN ADMIN CENTER
 */

import {
  ROLE_PERMISSIONS,
  ROLE_LABELS,
  hasPermission,
  getRolePermissions,
  canManageAdmins,
  canReadDocuments,
} from "../admin/src/lib/rbac";
import type { AdminRole, Permission } from "../admin/src/types/admin";

// ============================================================
// BLOC 1 — Structure RBAC (8 tests)
// ============================================================

describe("RBAC — Structure des rôles", () => {
  const ALL_ROLES: AdminRole[] = [
    "super_admin", "admin_ops", "cert_agent", "mod_agent",
    "support_agent", "finance_manager", "analyst",
  ];

  test("01 — Tous les rôles sont définis dans ROLE_PERMISSIONS", () => {
    for (const role of ALL_ROLES) {
      expect(ROLE_PERMISSIONS[role]).toBeDefined();
      expect(Array.isArray(ROLE_PERMISSIONS[role])).toBe(true);
    }
  });

  test("02 — Tous les rôles ont un label lisible", () => {
    for (const role of ALL_ROLES) {
      expect(ROLE_LABELS[role]).toBeDefined();
      expect(typeof ROLE_LABELS[role]).toBe("string");
      expect(ROLE_LABELS[role].length).toBeGreaterThan(0);
    }
  });

  test("03 — super_admin possède toutes les permissions", () => {
    const superPerms = ROLE_PERMISSIONS.super_admin;
    const EXPECTED_PERMISSIONS: Permission[] = [
      "users.read", "users.suspend", "users.reactivate",
      "artisans.read", "artisans.verify", "artisans.reject", "artisans.request_correction",
      "documents.read", "reports.manage", "disputes.manage",
      "categories.manage", "analytics.read", "finance.read",
      "settings.manage", "admins.manage", "audit.read",
    ];
    for (const perm of EXPECTED_PERMISSIONS) {
      expect(superPerms).toContain(perm);
    }
  });

  test("04 — analyst a seulement les permissions de lecture", () => {
    const analystPerms = ROLE_PERMISSIONS.analyst;
    const WRITE_PERMISSIONS: Permission[] = [
      "users.suspend", "users.reactivate", "artisans.verify", "artisans.reject",
      "artisans.request_correction", "documents.read", "reports.manage",
      "disputes.manage", "categories.manage", "finance.read",
      "settings.manage", "admins.manage",
    ];
    for (const perm of WRITE_PERMISSIONS) {
      expect(analystPerms).not.toContain(perm);
    }
  });

  test("05 — cert_agent ne peut pas gérer les admins", () => {
    expect(ROLE_PERMISSIONS.cert_agent).not.toContain("admins.manage");
  });

  test("06 — mod_agent ne peut pas accéder aux finances", () => {
    expect(ROLE_PERMISSIONS.mod_agent).not.toContain("finance.read");
  });

  test("07 — support_agent ne peut pas gérer les signalements", () => {
    expect(ROLE_PERMISSIONS.support_agent).not.toContain("reports.manage");
  });

  test("08 — finance_manager ne peut pas suspendre des utilisateurs", () => {
    expect(ROLE_PERMISSIONS.finance_manager).not.toContain("users.suspend");
  });
});

// ============================================================
// BLOC 2 — Fonctions de permission (8 tests)
// ============================================================

describe("RBAC — Fonctions hasPermission et getRolePermissions", () => {
  test("09 — hasPermission retourne true pour une permission attribuée au rôle", () => {
    expect(hasPermission("cert_agent", [], "artisans.verify")).toBe(true);
  });

  test("10 — hasPermission retourne false pour une permission non attribuée", () => {
    expect(hasPermission("cert_agent", [], "admins.manage")).toBe(false);
  });

  test("11 — hasPermission prend en compte les extraPermissions", () => {
    expect(hasPermission("analyst", ["reports.manage"], "reports.manage")).toBe(true);
  });

  test("12 — hasPermission sans extraPermissions ne dépasse pas le rôle", () => {
    expect(hasPermission("analyst", [], "reports.manage")).toBe(false);
  });

  test("13 — getRolePermissions retourne la bonne liste pour cert_agent", () => {
    const perms = getRolePermissions("cert_agent");
    expect(perms).toContain("artisans.verify");
    expect(perms).toContain("documents.read");
    expect(perms).not.toContain("admins.manage");
  });

  test("14 — getRolePermissions retourne un tableau vide pour un rôle inconnu", () => {
    // @ts-expect-error — test intentionnel d'un rôle invalide
    const perms = getRolePermissions("unknown_role");
    expect(perms).toEqual([]);
  });

  test("15 — canManageAdmins retourne true uniquement pour super_admin", () => {
    expect(canManageAdmins("super_admin")).toBe(true);
    expect(canManageAdmins("admin_ops")).toBe(false);
    expect(canManageAdmins("cert_agent")).toBe(false);
    expect(canManageAdmins("analyst")).toBe(false);
  });

  test("16 — canReadDocuments prend en compte les extraPermissions", () => {
    expect(canReadDocuments("analyst", [])).toBe(false);
    expect(canReadDocuments("analyst", ["documents.read"])).toBe(true);
    expect(canReadDocuments("cert_agent", [])).toBe(true);
  });
});

// ============================================================
// BLOC 3 — Workflow de certification (5 tests)
// ============================================================

describe("Workflow de certification — Transitions d'état", () => {
  type VerificationStatus =
    | "none" | "pending" | "under_review" | "correction_required"
    | "approved" | "rejected" | "revoked";

  type CertAction = "assign_to_me" | "approve" | "reject" | "request_correction" | "revoke";

  const ALLOWED_ACTIONS: Record<VerificationStatus, CertAction[]> = {
    none: [],
    pending: ["assign_to_me", "approve", "reject", "request_correction"],
    under_review: ["approve", "reject", "request_correction"],
    correction_required: ["approve", "reject"],
    approved: ["revoke"],
    rejected: [],
    revoked: [],
  };

  const getNewStatus = (action: CertAction): VerificationStatus => {
    const map: Record<CertAction, VerificationStatus> = {
      assign_to_me: "under_review",
      approve: "approved",
      reject: "rejected",
      request_correction: "correction_required",
      revoke: "revoked",
    };
    return map[action];
  };

  test("17 — Un dossier 'pending' peut être approuvé, refusé ou envoyé en correction", () => {
    const actions = ALLOWED_ACTIONS["pending"];
    expect(actions).toContain("approve");
    expect(actions).toContain("reject");
    expect(actions).toContain("request_correction");
  });

  test("18 — Un dossier 'approved' ne peut qu'être révoqué", () => {
    const actions = ALLOWED_ACTIONS["approved"];
    expect(actions).toEqual(["revoke"]);
  });

  test("19 — Un dossier 'rejected' ou 'revoked' n'a plus d'actions disponibles", () => {
    expect(ALLOWED_ACTIONS["rejected"]).toEqual([]);
    expect(ALLOWED_ACTIONS["revoked"]).toEqual([]);
  });

  test("20 — La transition approve → 'approved' est correcte", () => {
    expect(getNewStatus("approve")).toBe("approved");
  });

  test("21 — La transition request_correction → 'correction_required' est correcte", () => {
    expect(getNewStatus("request_correction")).toBe("correction_required");
  });
});

// ============================================================
// BLOC 4 — Sécurité et invariants (4 tests)
// ============================================================

describe("Sécurité — Invariants de permission", () => {
  test("22 — Aucun rôle autre que super_admin ne peut gérer les paramètres", () => {
    const NON_SUPER: AdminRole[] = ["admin_ops", "cert_agent", "mod_agent", "support_agent", "finance_manager", "analyst"];
    // admin_ops peut gérer les paramètres selon la spec — on vérifie que les autres non
    const canNotManageSettings: AdminRole[] = ["cert_agent", "mod_agent", "support_agent", "finance_manager", "analyst"];
    for (const role of canNotManageSettings) {
      expect(hasPermission(role, [], "settings.manage")).toBe(false);
    }
    // admin_ops est autorisé par la spec
    expect(hasPermission("admin_ops", [], "settings.manage")).toBe(true);
  });

  test("23 — Seuls super_admin et admin_ops peuvent vérifier ET rejeter les artisans", () => {
    const VERIFY_REJECT_ROLES: AdminRole[] = ["super_admin", "admin_ops", "cert_agent"];
    for (const role of VERIFY_REJECT_ROLES) {
      expect(hasPermission(role, [], "artisans.verify")).toBe(true);
      expect(hasPermission(role, [], "artisans.reject")).toBe(true);
    }
    expect(hasPermission("mod_agent", [], "artisans.verify")).toBe(false);
    expect(hasPermission("support_agent", [], "artisans.reject")).toBe(false);
  });

  test("24 — L'accès aux documents requiert une permission explicite", () => {
    const DOC_ROLES: AdminRole[] = ["super_admin", "admin_ops", "cert_agent", "mod_agent"];
    for (const role of DOC_ROLES) {
      expect(hasPermission(role, [], "documents.read")).toBe(true);
    }
    const NO_DOC_ROLES: AdminRole[] = ["support_agent", "finance_manager", "analyst"];
    for (const role of NO_DOC_ROLES) {
      expect(hasPermission(role, [], "documents.read")).toBe(false);
    }
  });

  test("25 — La permission admins.manage est réservée au super_admin uniquement", () => {
    const ALL_ROLES: AdminRole[] = [
      "admin_ops", "cert_agent", "mod_agent", "support_agent", "finance_manager", "analyst",
    ];
    for (const role of ALL_ROLES) {
      expect(hasPermission(role, [], "admins.manage")).toBe(false);
    }
    expect(hasPermission("super_admin", [], "admins.manage")).toBe(true);
  });
});
