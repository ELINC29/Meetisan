import type { VerificationStatus, ReportStatus, DisputeStatus, TicketStatus } from "@/types/admin";
import { Badge } from "./Badge";

type StatusVariant = "default" | "success" | "warning" | "danger" | "info" | "neutral";

const VERIFICATION_STATUS: Record<VerificationStatus, { label: string; variant: StatusVariant }> = {
  none: { label: "Non soumis", variant: "neutral" },
  pending: { label: "En attente", variant: "warning" },
  under_review: { label: "En cours", variant: "info" },
  correction_required: { label: "Correction demandée", variant: "warning" },
  approved: { label: "Approuvé", variant: "success" },
  rejected: { label: "Refusé", variant: "danger" },
  revoked: { label: "Révoqué", variant: "danger" },
};

const REPORT_STATUS: Record<ReportStatus, { label: string; variant: StatusVariant }> = {
  open: { label: "Ouvert", variant: "danger" },
  under_review: { label: "En traitement", variant: "warning" },
  resolved: { label: "Résolu", variant: "success" },
  dismissed: { label: "Rejeté", variant: "neutral" },
  contested: { label: "Contesté", variant: "info" },
};

const DISPUTE_STATUS: Record<DisputeStatus, { label: string; variant: StatusVariant }> = {
  open: { label: "Ouvert", variant: "danger" },
  under_review: { label: "En traitement", variant: "warning" },
  pending_info: { label: "Infos manquantes", variant: "info" },
  resolved: { label: "Résolu", variant: "success" },
  closed: { label: "Clôturé", variant: "neutral" },
  reopened: { label: "Réouvert", variant: "warning" },
};

const TICKET_STATUS: Record<TicketStatus, { label: string; variant: StatusVariant }> = {
  open: { label: "Ouvert", variant: "danger" },
  in_progress: { label: "En cours", variant: "warning" },
  waiting_user: { label: "Attente utilisateur", variant: "info" },
  resolved: { label: "Résolu", variant: "success" },
  closed: { label: "Clôturé", variant: "neutral" },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const { label, variant } = VERIFICATION_STATUS[status] ?? { label: status, variant: "neutral" as StatusVariant };
  return <Badge label={label} variant={variant} />;
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const { label, variant } = REPORT_STATUS[status] ?? { label: status, variant: "neutral" as StatusVariant };
  return <Badge label={label} variant={variant} />;
}

export function DisputeStatusBadge({ status }: { status: DisputeStatus }) {
  const { label, variant } = DISPUTE_STATUS[status] ?? { label: status, variant: "neutral" as StatusVariant };
  return <Badge label={label} variant={variant} />;
}

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const { label, variant } = TICKET_STATUS[status] ?? { label: status, variant: "neutral" as StatusVariant };
  return <Badge label={label} variant={variant} />;
}
