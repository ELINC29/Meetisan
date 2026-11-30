import type { AdminRole, Permission } from "@/types/admin";

// Matrice des permissions par rôle
export const ROLE_PERMISSIONS: Record<AdminRole, Permission[]> = {
  super_admin: [
    "users.read", "users.suspend", "users.reactivate",
    "artisans.read", "artisans.verify", "artisans.reject", "artisans.request_correction",
    "documents.read", "reports.manage", "disputes.manage",
    "categories.manage", "analytics.read", "finance.read",
    "settings.manage", "admins.manage", "audit.read",
    "bookings.read", "bookings.manage",
  ],
  admin_ops: [
    "users.read", "users.suspend", "users.reactivate",
    "artisans.read", "artisans.verify", "artisans.reject", "artisans.request_correction",
    "documents.read", "reports.manage", "disputes.manage",
    "categories.manage", "analytics.read", "settings.manage",
    "bookings.read", "bookings.manage",
  ],
  cert_agent: [
    "artisans.read", "artisans.verify", "artisans.reject", "artisans.request_correction",
    "documents.read", "analytics.read",
  ],
  mod_agent: [
    "users.read", "users.suspend",
    "artisans.read", "documents.read", "reports.manage", "analytics.read",
    "bookings.read",
  ],
  support_agent: [
    "users.read", "artisans.read", "disputes.manage", "analytics.read",
    "bookings.read",
  ],
  finance_manager: [
    "users.read", "artisans.read", "finance.read", "analytics.read",
    "bookings.read",
  ],
  analyst: [
    "users.read", "artisans.read", "analytics.read", "audit.read",
    "bookings.read",
  ],
};

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  admin_ops: "Administrateur opérationnel",
  cert_agent: "Agent de certification",
  mod_agent: "Agent de modération",
  support_agent: "Agent de support",
  finance_manager: "Responsable financier",
  analyst: "Analyste",
};

export function hasPermission(
  userRole: AdminRole,
  extraPermissions: Permission[],
  permission: Permission
): boolean {
  const rolePerms = ROLE_PERMISSIONS[userRole] ?? [];
  return rolePerms.includes(permission) || extraPermissions.includes(permission);
}

export function getRolePermissions(role: AdminRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function canManageAdmins(role: AdminRole): boolean {
  return hasPermission(role, [], "admins.manage");
}

export function canReadDocuments(role: AdminRole, extraPermissions: Permission[]): boolean {
  return hasPermission(role, extraPermissions, "documents.read");
}
