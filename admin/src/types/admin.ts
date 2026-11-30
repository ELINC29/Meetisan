// ============================================================
// MEETISAN ADMIN CENTER — Types et interfaces
// ============================================================

// === RBAC ===

export type AdminRole =
  | "super_admin"
  | "admin_ops"
  | "cert_agent"
  | "mod_agent"
  | "support_agent"
  | "finance_manager"
  | "analyst";

export type Permission =
  | "users.read"
  | "users.suspend"
  | "users.reactivate"
  | "artisans.read"
  | "artisans.verify"
  | "artisans.reject"
  | "artisans.request_correction"
  | "documents.read"
  | "reports.manage"
  | "disputes.manage"
  | "categories.manage"
  | "analytics.read"
  | "finance.read"
  | "settings.manage"
  | "admins.manage"
  | "audit.read"
  | "bookings.read"
  | "bookings.manage";

export interface AdminUser {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role: AdminRole;
  permissions: Permission[];
  is_active: boolean;
  created_at: string;
  created_by: string | null;
  last_login_at: string | null;
}

// === UTILISATEURS ===

export interface Client {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  created_at: string;
  is_suspended: boolean;
  suspension_reason: string | null;
  booking_count: number;
  report_count: number;
}

export interface Artisan {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  specialty: string | null;
  location: string | null;
  is_verified: boolean;
  verification_status: VerificationStatus;
  plan: string | null;
  badge: string | null;
  rating_avg: number | null;
  jobs_count: number;
  created_at: string;
  is_suspended: boolean;
  suspension_reason: string | null;
  id_card_url: string | null;
  selfie_url: string | null;
}

// === CERTIFICATION ===

export type VerificationStatus =
  | "none"
  | "pending"
  | "under_review"
  | "correction_required"
  | "approved"
  | "rejected"
  | "revoked";

export interface CertificationDossier {
  id: string;
  artisan_id: string;
  artisan: Pick<Artisan, "full_name" | "email" | "phone" | "specialty" | "id_card_url" | "selfie_url">;
  status: VerificationStatus;
  submitted_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  reviewer_name: string | null;
  decision_reason: string | null;
  correction_note: string | null;
}

export type CertificationAction =
  | "approve"
  | "reject"
  | "request_correction"
  | "revoke"
  | "assign_to_me";

// === SIGNALEMENTS ===

export type ReportCategory =
  | "fake_profile"
  | "scam"
  | "inappropriate_behavior"
  | "suspicious_document"
  | "problematic_service"
  | "abusive_content"
  | "identity_theft"
  | "other";

export type ReportStatus = "open" | "under_review" | "resolved" | "dismissed" | "contested";
export type ReportPriority = "low" | "medium" | "high" | "critical";

export interface Report {
  id: string;
  category: ReportCategory;
  priority: ReportPriority;
  status: ReportStatus;
  description: string;
  author_id: string;
  author_email: string;
  target_id: string;
  target_type: "client" | "artisan";
  target_email: string;
  assigned_to: string | null;
  assigned_name: string | null;
  decision: string | null;
  created_at: string;
  updated_at: string;
}

// === LITIGES ===

export type DisputeStatus =
  | "open"
  | "under_review"
  | "pending_info"
  | "resolved"
  | "closed"
  | "reopened";

export interface Dispute {
  id: string;
  booking_id: string | null;
  client_id: string;
  client_email: string;
  artisan_id: string;
  artisan_email: string;
  reason: string;
  description: string;
  status: DisputeStatus;
  assigned_to: string | null;
  assigned_name: string | null;
  resolution: string | null;
  created_at: string;
  updated_at: string;
}

// === SUPPORT ===

export type TicketCategory = "account" | "booking" | "payment" | "certification" | "technical" | "other";
export type TicketStatus = "open" | "in_progress" | "waiting_user" | "resolved" | "closed";
export type TicketPriority = "low" | "medium" | "high" | "urgent";

export interface SupportTicket {
  id: string;
  category: TicketCategory;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  author_id: string;
  author_email: string;
  author_role: "client" | "artisan";
  assigned_to: string | null;
  assigned_name: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface TicketMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_email: string;
  is_internal: boolean;
  content: string;
  created_at: string;
}

// === CATÉGORIES ===

export interface Category {
  id: string;
  name: string;
  icon: string | null;
  display_order: number;
  is_active: boolean;
  artisan_count: number;
}

export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  is_active: boolean;
}

// === NOTIFICATIONS ADMIN ===

export type AdminNotificationType =
  | "new_certification"
  | "dossier_corrected"
  | "new_report"
  | "new_dispute"
  | "new_ticket"
  | "sensitive_action"
  | "security_event";

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  title: string;
  body: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
  target_role: AdminRole | null;
  target_user_id: string | null;
}

// === AUDIT ===

export type AuditAction =
  | "artisan.certified"
  | "artisan.rejected"
  | "artisan.revoked"
  | "artisan.correction_requested"
  | "document.viewed"
  | "user.suspended"
  | "user.reactivated"
  | "admin.permission_changed"
  | "report.handled"
  | "dispute.resolved"
  | "setting.changed"
  | "admin.created"
  | "admin.deactivated";

export interface AuditEntry {
  id: string;
  admin_id: string;
  admin_email: string;
  action: AuditAction;
  resource_type: string;
  resource_id: string;
  reason: string | null;
  result: "success" | "failure";
  metadata: Record<string, string | number | boolean | null>;
  created_at: string;
}

// === DASHBOARD ===

export type DateFilter = "today" | "7d" | "30d" | "month" | "year" | "custom";

export interface DashboardStats {
  total_clients: number | null;
  total_artisans: number | null;
  verified_artisans: number | null;
  unverified_artisans: number | null;
  pending_dossiers: number | null;
  suspended_accounts: number | null;
  new_registrations: number | null;
  open_reports: number | null;
  open_disputes: number | null;
  open_tickets: number | null;
}

// === PAGINATION ===

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface TableFilter {
  search?: string;
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}
