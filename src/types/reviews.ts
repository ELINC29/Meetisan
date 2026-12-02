// Types Mission 010 — Avis, réputation, badges, qualité

export type ReviewStatus = 'pending_publish' | 'published' | 'rejected' | 'hidden';
export type ReviewCriterion = 'quality' | 'punctuality' | 'communication' | 'value';
export type ReviewReportReason = 'fake' | 'inappropriate' | 'spam' | 'harassment' | 'other';
export type BadgeCategory = 'identity' | 'experience' | 'quality' | 'reliability';
export type AfterSalesType = 'defect' | 'incomplete' | 'guarantee' | 'other';
export type AfterSalesStatus = 'open' | 'acknowledged' | 'in_progress' | 'resolved' | 'closed' | 'disputed';

export interface Review {
  id: string;
  booking_id: string;
  client_id: string;
  artisan_id: string;
  rating: number; // 1-5
  title?: string | null;
  body?: string | null;
  would_recommend: boolean;
  status: ReviewStatus;
  published_at?: string | null;
  rejection_reason?: string | null;
  submitted_at: string;
  updated_at: string;
}

export interface ReviewCriteria {
  id: string;
  review_id: string;
  criterion: ReviewCriterion;
  score: number; // 1-5
}

export interface ReviewResponse {
  id: string;
  review_id: string;
  artisan_id: string;
  body: string;
  created_at: string;
  updated_at: string;
  is_hidden: boolean;
}

export interface ReviewReport {
  id: string;
  review_id: string;
  reporter_id: string;
  reason: ReviewReportReason;
  details?: string | null;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  created_at: string;
}

export interface ReviewWithDetails extends Review {
  criteria?: ReviewCriteria[];
  my_response?: ReviewResponse | null;
}

export interface BadgeDefinition {
  id: string;
  code: string;
  label: string;
  description?: string | null;
  icon: string;
  category: BadgeCategory;
  sort_order: number;
}

export interface ArtisanBadge {
  artisan_id: string;
  badge_code: string;
  label: string;
  icon: string;
  category: BadgeCategory;
  awarded_at: string;
}

export interface CriteriaAvg {
  quality?: number | null;
  punctuality?: number | null;
  communication?: number | null;
  value?: number | null;
}

export interface ArtisanReputation {
  rating_avg: number | null;
  reviews_count: number;
  recommendation_rate: number; // 0-100
  completion_rate: number; // 0-100
  response_time_hours: number | null;
  jobs_count: number;
  badges: ArtisanBadge[];
  criteria_avg: CriteriaAvg;
}

export interface ArtisanPublicProfile {
  found: boolean;
  id: string;
  full_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  city: string | null;
  is_verified: boolean;
  is_available: boolean;
  base_price: number | null;
  plan: string | null;
  rating_avg: number | null;
  reviews_count: number;
  recommendation_rate: number;
  completion_rate: number;
  response_time_hours: number | null;
  jobs_count: number;
  badges: ArtisanBadge[];
  recent_reviews: Array<ReviewWithResponse>;
  criteria_avg: CriteriaAvg;
}

export interface ReviewWithResponse {
  id: string;
  rating: number;
  title?: string | null;
  body?: string | null;
  would_recommend: boolean;
  published_at: string;
  response?: {
    body: string;
    created_at: string;
  } | null;
}

export interface ArtisanReviewsDashboard {
  success: boolean;
  artisan_id: string;
  rating_avg: number | null;
  reviews_count: number;
  recommendation_rate: number;
  completion_rate: number;
  response_time_hours: number | null;
  jobs_count: number;
  reviews: Array<ReviewWithDetails & { my_response?: ReviewResponse | null; booking_id: string }>;
  criteria_avg: CriteriaAvg;
  badges: ArtisanBadge[];
}

export interface AfterSalesRequest {
  id: string;
  booking_id: string;
  client_id: string;
  artisan_id: string;
  type: AfterSalesType;
  description: string;
  status: AfterSalesStatus;
  resolution?: string | null;
  media_urls: string[];
  responded_at?: string | null;
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArtisanFeedback {
  id: string;
  booking_id: string;
  artisan_id: string;
  client_id: string;
  communication: number; // 1-5
  punctuality: number; // 1-5
  payment_ease: number; // 1-5
  would_work_again: boolean;
  private_notes?: string | null;
  submitted_at: string;
}

// Libellés
export const CRITERION_LABELS: Record<ReviewCriterion, string> = {
  quality:       'Qualité du travail',
  punctuality:   'Ponctualité',
  communication: 'Communication',
  value:         'Rapport qualité/prix',
};

export const REPORT_REASON_LABELS: Record<ReviewReportReason, string> = {
  fake:          'Avis faux',
  inappropriate: 'Contenu inapproprié',
  spam:          'Spam',
  harassment:    'Harcèlement',
  other:         'Autre',
};

export const AFTER_SALES_TYPE_LABELS: Record<AfterSalesType, string> = {
  defect:     'Défaut constaté',
  incomplete: 'Travaux incomplets',
  guarantee:  'Garantie',
  other:      'Autre',
};

export const AFTER_SALES_STATUS_LABELS: Record<AfterSalesStatus, string> = {
  open:         'Ouvert',
  acknowledged: 'Pris en compte',
  in_progress:  'En cours',
  resolved:     'Résolu',
  closed:       'Clôturé',
  disputed:     'En litige',
};

export const BADGE_CATEGORY_LABELS: Record<BadgeCategory, string> = {
  identity:    'Identité',
  experience:  'Expérience',
  quality:     'Qualité',
  reliability: 'Fiabilité',
};
