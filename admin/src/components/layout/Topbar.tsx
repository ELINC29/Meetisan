import { useAdminContext } from "@/contexts/AdminContext";
import { ROLE_LABELS } from "@/lib/rbac";

interface TopbarProps {
  title: string;
  breadcrumbs?: { label: string; path?: string }[];
}

export function Topbar({ title, breadcrumbs = [] }: TopbarProps) {
  const { adminUser, notifications, unreadCount, markNotificationRead } = useAdminContext();
  const [showNotifications, setShowNotifications] = useState(false);

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between">
      <div>
        {breadcrumbs.length > 0 && (
          <div className="flex items-center gap-1 text-xs text-gray-500 mb-0.5">
            <span>Admin</span>
            {breadcrumbs.map((b, i) => (
              <span key={i} className="flex items-center gap-1">
                <span>›</span>
                <span className={i === breadcrumbs.length - 1 ? "text-orange-600" : ""}>{b.label}</span>
              </span>
            ))}
          </div>
        )}
        <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
      </div>

      <div className="flex items-center gap-4">
        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            🔔
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-full mt-1 w-80 bg-white border border-gray-200 rounded-xl shadow-lg z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-gray-900">
                Notifications
              </div>
              <ul className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <li className="px-4 py-6 text-center text-sm text-gray-500">Aucune notification</li>
                ) : (
                  notifications.slice(0, 10).map((n) => (
                    <li
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`px-4 py-3 border-b border-gray-50 cursor-pointer hover:bg-gray-50 transition-colors ${
                        !n.is_read ? "bg-orange-50" : ""
                      }`}
                    >
                      <p className="text-sm font-medium text-gray-900">{n.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>

        {/* Profil */}
        {adminUser && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
              {adminUser.email.charAt(0).toUpperCase()}
            </div>
            <div className="text-right hidden md:block">
              <p className="text-xs font-medium text-gray-900">{adminUser.full_name ?? adminUser.email}</p>
              <p className="text-xs text-gray-500">{ROLE_LABELS[adminUser.role]}</p>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

// useState import needed
import { useState } from "react";
