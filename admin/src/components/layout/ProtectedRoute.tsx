import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAdminContext } from "@/contexts/AdminContext";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { hasPermission } from "@/lib/rbac";
import type { Permission } from "@/types/admin";

interface ProtectedRouteProps {
  children: ReactNode;
  permission?: Permission;
}

export function ProtectedRoute({ children, permission }: ProtectedRouteProps) {
  const { adminUser, isLoading, isAuthenticated } = useAdminContext();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" label="Vérification des accès…" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (permission && adminUser) {
    const allowed = hasPermission(adminUser.role, adminUser.permissions, permission);
    if (!allowed) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="text-5xl mb-4">🚫</div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Accès refusé</h2>
            <p className="text-gray-500 text-sm">
              Vous n'avez pas la permission d'accéder à cette section.
            </p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}
