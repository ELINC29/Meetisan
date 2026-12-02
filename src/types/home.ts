// Types Mission 011 — Espaces Home, Équipements, Maintenance, Garanties

// ── Logements ────────────────────────────────────────────────────────────────
export type HomeType = 'apartment' | 'house' | 'villa' | 'studio' | 'office' | 'other';

export interface Home {
  id: string;
  user_id: string;
  name: string;
  home_type: HomeType;
  address: string | null;
  city: string | null;
  district: string | null;
  area_sqm: number | null;
  construction_year: number | null;
  is_primary: boolean;
  is_archived: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateHomeInput {
  name: string;
  home_type?: HomeType;
  address?: string;
  city?: string;
  district?: string;
  area_sqm?: number;
  construction_year?: number;
  is_primary?: boolean;
  notes?: string;
}

// ── Catégories équipements ───────────────────────────────────────────────────
export interface EquipmentCategory {
  id: number;
  code: string;
  label: string;
  icon: string | null;
}

// ── Équipements ──────────────────────────────────────────────────────────────
export type ConditionState = 'new' | 'good' | 'fair' | 'poor' | 'unknown';

export interface HomeEquipment {
  id: string;
  user_id: string;
  home_id: string | null;
  category_code: string;
  name: string;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  purchase_price: number | null;
  condition_state: ConditionState;
  photo_url: string | null;
  notes: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateEquipmentInput {
  home_id?: string;
  category_code: string;
  name: string;
  brand?: string;
  model?: string;
  serial_number?: string;
  purchase_date?: string;
  purchase_price?: number;
  condition_state?: ConditionState;
  photo_url?: string;
  notes?: string;
}

// ── Rappels de maintenance ───────────────────────────────────────────────────
export type ReminderType =
  | 'custom' | 'periodic' | 'warranty_expiry'
  | 'mileage' | 'registration' | 'insurance'
  | 'technical_check' | 'oil_change' | 'tire'
  | 'brake' | 'battery' | 'ac_service' | 'revision';

export type ReminderStatus = 'pending' | 'done' | 'snoozed' | 'cancelled';
export type ReminderSource = 'user' | 'artisan' | 'system';

export interface MaintenanceReminder {
  id: string;
  user_id: string;
  home_id: string | null;
  equipment_id: string | null;
  vehicle_id: string | null;
  booking_id: string | null;
  title: string;
  description: string | null;
  reminder_type: ReminderType;
  due_date: string | null;
  due_mileage_km: number | null;
  recurrence_days: number | null;
  source: ReminderSource;
  status: ReminderStatus;
  snoozed_until: string | null;
  completed_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// ── Carnet d'entretien ───────────────────────────────────────────────────────
export type LogSource = 'meetisan' | 'manual';

export interface MaintenanceLog {
  id: string;
  user_id: string;
  equipment_id: string | null;
  vehicle_id: string | null;
  booking_id: string | null;
  reminder_id: string | null;
  source: LogSource;
  date: string;
  professional: string | null;
  artisan_id: string | null;
  description: string;
  parts_replaced: string | null;
  cost_declared: number | null;
  next_service_date: string | null;
  next_service_mileage: number | null;
  document_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// ── Garanties ────────────────────────────────────────────────────────────────
export type WarrantyType = 'manufacturer' | 'artisan' | 'retailer' | 'extended' | 'other';
export type WarrantyStatus = 'active' | 'expired' | 'claimed' | 'voided';

export interface Warranty {
  id: string;
  user_id: string;
  equipment_id: string | null;
  vehicle_id: string | null;
  booking_id: string | null;
  artisan_id: string | null;
  warranty_type: WarrantyType;
  title: string;
  description: string | null;
  conditions: string | null;
  start_date: string;
  end_date: string;
  document_url: string | null;
  status: WarrantyStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

// ── Dépenses ─────────────────────────────────────────────────────────────────
export type ExpenseType = 'service' | 'purchase' | 'repair' | 'insurance' | 'other';

export interface HomeExpense {
  id: string;
  user_id: string;
  home_id: string | null;
  vehicle_id: string | null;
  equipment_id: string | null;
  booking_id: string | null;
  expense_type: ExpenseType;
  category_code: string | null;
  amount_declared: number | null;
  amount_confirmed: number | null;
  currency: string;
  expense_date: string;
  description: string | null;
  created_at: string;
}

// ── Résumé logement ──────────────────────────────────────────────────────────
export interface HomeSummary {
  success: boolean;
  home?: Home;
  equipment_count?: number;
  total_expenses_xof?: number;
  upcoming_reminders?: number;
}
