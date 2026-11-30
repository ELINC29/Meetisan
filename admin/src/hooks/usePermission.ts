import { useAdminContext } from "@/contexts/AdminContext";
import { hasPermission } from "@/lib/rbac";
import type { Permission } from "@/types/admin";

export function usePermission(permission: Permission): boolean {
  const { adminUser } = useAdminContext();
  if (!adminUser) return false;
  return hasPermission(adminUser.role, adminUser.permissions, permission);
}

export function usePermissions(permissions: Permission[]): boolean {
  const { adminUser } = useAdminContext();
  if (!adminUser) return false;
  return permissions.every((p) => hasPermission(adminUser.role, adminUser.permissions, p));
}
