import { AdminLayout } from "@/components/layout/AdminLayout";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAdminContext } from "@/contexts/AdminContext";
import type { AdminNotificationType } from "@/types/admin";

const TYPE_LABELS: Record<AdminNotificationType, string> = {
  new_certification: "Nouvelle certification",
  dossier_corrected: "Dossier corrigé",
  new_report: "Nouveau signalement",
  new_dispute: "Nouveau litige",
  new_ticket: "Ticket support",
  sensitive_action: "Action sensible",
  security_event: "Événement de sécurité",
};

const TYPE_VARIANTS: Partial<Record<AdminNotificationType, "danger" | "warning" | "info" | "success">> = {
  new_report: "danger",
  new_dispute: "warning",
  security_event: "danger",
  new_certification: "info",
  dossier_corrected: "success",
};

export function NotificationsPage() {
  const { notifications, unreadCount, markNotificationRead, refreshNotifications } = useAdminContext();

  return (
    <AdminLayout title="Notifications" breadcrumbs={[{ label: "Notifications" }]}>
      <div className="flex items-center justify-between mb-6">
        <p className="text-sm text-gray-600">
          {unreadCount > 0 ? (
            <span className="font-semibold text-orange-600">{unreadCount} non lue(s)</span>
          ) : (
            "Toutes les notifications sont lues"
          )}
        </p>
        <button
          onClick={refreshNotifications}
          className="text-sm text-orange-600 hover:text-orange-800 font-medium"
        >
          🔄 Actualiser
        </button>
      </div>

      {notifications.length === 0 ? (
        <EmptyState icon="🔔" title="Aucune notification" description="Vous êtes à jour." />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => { if (!n.is_read) markNotificationRead(n.id); }}
              className={`bg-white rounded-xl border p-4 cursor-pointer transition-colors ${
                n.is_read ? "border-gray-200" : "border-orange-300 bg-orange-50"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge
                      label={TYPE_LABELS[n.type] ?? n.type}
                      variant={TYPE_VARIANTS[n.type] ?? "neutral"}
                    />
                    {!n.is_read && (
                      <span className="w-2 h-2 rounded-full bg-orange-500 inline-block" />
                    )}
                  </div>
                  <p className="font-semibold text-sm text-gray-900">{n.title}</p>
                  <p className="text-sm text-gray-600">{n.body}</p>
                </div>
                <div className="text-xs text-gray-400 whitespace-nowrap">
                  {new Date(n.created_at).toLocaleString("fr-FR")}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
