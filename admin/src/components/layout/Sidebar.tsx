import { NavLink, useNavigate } from "react-router-dom";
import { useAdminContext } from "@/contexts/AdminContext";
import { hasPermission } from "@/lib/rbac";
import type { Permission } from "@/types/admin";

interface NavItem {
  path: string;
  label: string;
  icon: string;
  permission?: Permission;
  badge?: number;
}

const NAV_ITEMS: NavItem[] = [
  { path: "/dashboard", label: "Tableau de bord", icon: "📊" },
  { path: "/clients", label: "Clients", icon: "👥", permission: "users.read" },
  { path: "/artisans", label: "Artisans", icon: "👷", permission: "artisans.read" },
  { path: "/certification", label: "Certification", icon: "🪪", permission: "artisans.verify" },
  { path: "/reports", label: "Signalements", icon: "🚨", permission: "reports.manage" },
  { path: "/disputes", label: "Litiges", icon: "⚖️", permission: "disputes.manage" },
  { path: "/support", label: "Support", icon: "🎧", permission: "disputes.manage" },
  { path: "/categories", label: "Métiers", icon: "🔧", permission: "categories.manage" },
  { path: "/geography", label: "Géographie", icon: "📍", permission: "categories.manage" },
  { path: "/bookings", label: "Réservations", icon: "📋", permission: "bookings.read" as Permission },
  { path: "/communications", label: "Communications", icon: "💬", permission: "reports.manage" },
  { path: "/quality", label: "Centre Qualité", icon: "⭐", permission: "reports.manage" },
  { path: "/notifications", label: "Notifications", icon: "🔔" },
  { path: "/audit", label: "Journal d'audit", icon: "📋", permission: "audit.read" },
  { path: "/statistics", label: "Statistiques", icon: "📈", permission: "analytics.read" },
  { path: "/admins", label: "Administrateurs", icon: "🛡️", permission: "admins.manage" },
];

export function Sidebar() {
  const { adminUser, signOut } = useAdminContext();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!item.permission) return true;
    if (!adminUser) return false;
    return hasPermission(adminUser.role, adminUser.permissions, item.permission);
  });

  return (
    <aside className="w-64 bg-gray-900 text-white flex flex-col h-screen fixed left-0 top-0">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-orange-500 rounded-lg flex items-center justify-center text-xl">👷</div>
          <div>
            <div className="font-bold text-sm leading-tight">MEETISAN</div>
            <div className="text-xs text-orange-400 font-medium">ADMIN CENTER</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        <ul className="space-y-0.5">
          {visibleItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-orange-600 text-white"
                      : "text-gray-300 hover:bg-gray-800 hover:text-white"
                  }`
                }
              >
                <span className="text-base">{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className="bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 min-w-5 text-center">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Profil admin */}
      {adminUser && (
        <div className="p-4 border-t border-gray-700">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center text-sm font-bold">
              {adminUser.email.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white truncate">{adminUser.email}</p>
              <p className="text-xs text-orange-400">{adminUser.role.replace("_", " ")}</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full text-left text-xs text-gray-400 hover:text-white transition-colors px-1"
          >
            🚪 Déconnexion
          </button>
        </div>
      )}
    </aside>
  );
}
