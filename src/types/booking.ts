// Types métier Mission 008 — Réservations, devis, interventions

export type BookingStatus =
  | 'draft' | 'pending' | 'accepted' | 'rejected'
  | 'quote_pending' | 'quote_sent' | 'quote_accepted'
  | 'scheduled' | 'on_the_way' | 'arrived' | 'in_progress'
  | 'completion_pending' | 'completed' | 'cancelled' | 'disputed' | 'closed';

export type BookingType = 'standard' | 'express' | 'devis';
export type UrgencyLevel = 'normal' | 'urgent' | 'very_urgent';

export interface Booking {
  id: string;
  client_id: string;
  artisan_id: string;
  booking_type: BookingType;
  subcategory_id?: string | null;
  description: string;
  address: string;
  commune?: string | null;
  quartier_intervention?: string | null;
  latitude_intervention?: number | null;
  longitude_intervention?: number | null;
  preferred_date?: string | null;
  preferred_time_slot?: string | null;
  urgency_level: UrgencyLevel;
  budget_fcfa?: number | null;
  additional_notes?: string | null;
  is_express: boolean;
  status: BookingStatus;
  cancellation_reason?: string | null;
  idempotency_key?: string;
  accepted_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  scheduled_at?: string | null;
  created_at: string;
}

export interface BookingStatusHistoryEntry {
  id: string;
  booking_id: string;
  old_status: BookingStatus | null;
  new_status: BookingStatus;
  actor_id?: string | null;
  actor_role: 'client' | 'artisan' | 'admin' | 'system';
  reason?: string | null;
  created_at: string;
}

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired' | 'superseded';
export type QuoteItemType = 'labor' | 'material' | 'travel' | 'other';

export interface QuoteItem {
  id: string;
  quote_id: string;
  item_type: QuoteItemType;
  description: string;
  quantity: number;
  unit_price_fcfa: number;
  total_price_fcfa: number;
  sort_order: number;
}

export interface Quote {
  id: string;
  reference: string;
  booking_id: string;
  artisan_id: string;
  client_id: string;
  parent_quote_id?: string | null;
  version: number;
  status: QuoteStatus;
  description?: string | null;
  conditions?: string | null;
  warranty_description?: string | null;
  valid_until?: string | null;
  estimated_duration_hours?: number | null;
  subtotal_labor_fcfa: number;
  subtotal_material_fcfa: number;
  subtotal_travel_fcfa: number;
  discount_amount_fcfa: number;
  total_amount_fcfa: number;
  created_at: string;
  updated_at: string;
  sent_at?: string | null;
  responded_at?: string | null;
  items?: QuoteItem[];
}

export type InterventionStatus =
  | 'scheduled' | 'on_the_way' | 'arrived' | 'in_progress'
  | 'completion_pending' | 'completed' | 'disputed' | 'cancelled';

export interface Intervention {
  id: string;
  booking_id: string;
  artisan_id: string;
  client_id: string;
  status: InterventionStatus;
  start_confirmed_by_artisan: boolean;
  start_confirmed_by_client: boolean;
  end_confirmed_by_artisan: boolean;
  end_confirmed_by_client: boolean;
  scheduled_at?: string | null;
  artisan_departed_at?: string | null;
  artisan_arrived_at?: string | null;
  work_started_at?: string | null;
  work_ended_at?: string | null;
  client_confirmed_at?: string | null;
  closed_at?: string | null;
  artisan_notes?: string | null;
  client_notes?: string | null;
  dispute_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArtisanSchedule {
  id: string;
  artisan_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
}

export interface ArtisanUnavailability {
  id: string;
  artisan_id: string;
  start_at: string;
  end_at: string;
  reason?: string | null;
  is_holiday: boolean;
}

export interface PaymentDeclaration {
  id: string;
  booking_id: string;
  declared_by: string;
  declared_role: 'client' | 'artisan';
  confirmed_by?: string | null;
  amount_fcfa: number;
  payment_method: 'cash' | 'wave' | 'orange_money' | 'bank_transfer' | 'other';
  declared_at: string;
  confirmed_at?: string | null;
  status: 'pending' | 'confirmed' | 'disputed';
  notes?: string | null;
  reference_external?: string | null;
}

export interface BookingAmendment {
  id: string;
  booking_id: string;
  quote_id?: string | null;
  created_by: string;
  reason: string;
  additional_description?: string | null;
  additional_amount_fcfa: number;
  additional_duration_hours?: number | null;
  status: 'pending' | 'accepted' | 'rejected';
  responded_by?: string | null;
  responded_at?: string | null;
  created_at: string;
}

// Machine d'état
export interface StatusTransition {
  from: BookingStatus;
  to: BookingStatus[];
  actorAllowed: ('client' | 'artisan' | 'admin')[];
  requiresReason?: boolean;
}

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  draft:              'Brouillon',
  pending:            'En attente',
  accepted:           'Acceptée',
  rejected:           'Refusée',
  quote_pending:      'Devis en cours',
  quote_sent:         'Devis envoyé',
  quote_accepted:     'Devis accepté',
  scheduled:          'Planifiée',
  on_the_way:         'Artisan en route',
  arrived:            'Artisan arrivé',
  in_progress:        'Intervention en cours',
  completion_pending: 'En attente de confirmation',
  completed:          'Terminée',
  cancelled:          'Annulée',
  disputed:           'Litige',
  closed:             'Clôturée',
};

export const URGENCY_LABELS: Record<UrgencyLevel, string> = {
  normal:     'Normal',
  urgent:     'Urgent',
  very_urgent: 'Très urgent',
};

export const BOOKING_TYPE_LABELS: Record<BookingType, string> = {
  standard: 'Standard',
  express:  'Express',
  devis:    'Demande de devis',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash:          'Espèces',
  wave:          'Wave',
  orange_money:  'Orange Money',
  bank_transfer: 'Virement bancaire',
  other:         'Autre',
};
