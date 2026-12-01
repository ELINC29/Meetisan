import { supabase } from './supabase';
import type { MaintenanceReminder, MaintenanceLog, Warranty } from '../types/home';

// ── Rappels ──────────────────────────────────────────────────────────────────

export async function getMyReminders(filters?: {
  status?: string;
  equipment_id?: string;
  vehicle_id?: string;
  home_id?: string;
}): Promise<{ data: MaintenanceReminder[] | null; error: string | null }> {
  let query = supabase
    .from('maintenance_reminders')
    .select('*')
    .order('due_date', { ascending: true });

  if (filters?.status) query = query.eq('status', filters.status);
  if (filters?.equipment_id) query = query.eq('equipment_id', filters.equipment_id);
  if (filters?.vehicle_id) query = query.eq('vehicle_id', filters.vehicle_id);
  if (filters?.home_id) query = query.eq('home_id', filters.home_id);

  const { data, error } = await query;
  if (error) return { data: null, error: error.message };
  return { data: data as MaintenanceReminder[], error: null };
}

export async function createReminder(input: Partial<MaintenanceReminder>): Promise<{ data: MaintenanceReminder | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: null, error: 'Non authentifié' };

  const { data, error } = await supabase
    .from('maintenance_reminders')
    .insert({ ...input, user_id: user.id })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as MaintenanceReminder, error: null };
}

export async function snoozeReminder(id: string, until: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('maintenance_reminders')
    .update({ status: 'snoozed', snoozed_until: until })
    .eq('id', id);

  return { error: error?.message ?? null };
}

export async function completeReminder(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('maintenance_reminders')
    .update({ status: 'done', completed_at: new Date().toISOString() })
    .eq('id', id);

  return { error: error?.message ?? null };
}

export async function cancelReminder(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('maintenance_reminders')
    .update({ status: 'cancelled' })
    .eq('id', id);

  return { error: error?.message ?? null };
}

// ── Carnet d'entretien ───────────────────────────────────────────────────────

export async function getMaintenanceLogs(filters?: {
  equipment_id?: string;
  vehicle_id?: string;
}): Promise<{ data: MaintenanceLog[] | null; error: string | null }> {
  let query = supabase
    .from('maintenance_logs')
    .select('*')
    .order('date', { ascending: false });

  if (filters?.equipment_id) query = query.eq('equipment_id', filters.equipment_id);
  if (filters?.vehicle_id) query = query.eq('vehicle_id', filters.vehicle_id);

  const { data, error } = await query;
  if (error) return { data: null, error: error.message };
  return { data: data as MaintenanceLog[], error: null };
}

export async function addManualLog(input: {
  equipment_id?: string;
  vehicle_id?: string;
  reminder_id?: string;
  date: string;
  professional?: string;
  description: string;
  parts_replaced?: string;
  cost_declared?: number;
  next_service_date?: string;
  document_url?: string;
  notes?: string;
}): Promise<{ data: MaintenanceLog | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: null, error: 'Non authentifié' };

  const { data, error } = await supabase
    .from('maintenance_logs')
    .insert({ ...input, user_id: user.id, source: 'manual' })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as MaintenanceLog, error: null };
}

// ── Garanties ────────────────────────────────────────────────────────────────

export async function getMyWarranties(filters?: {
  equipment_id?: string;
  vehicle_id?: string;
  status?: string;
}): Promise<{ data: Warranty[] | null; error: string | null }> {
  let query = supabase
    .from('warranties')
    .select('*')
    .order('end_date', { ascending: true });

  if (filters?.equipment_id) query = query.eq('equipment_id', filters.equipment_id);
  if (filters?.vehicle_id) query = query.eq('vehicle_id', filters.vehicle_id);
  if (filters?.status) query = query.eq('status', filters.status);

  const { data, error } = await query;
  if (error) return { data: null, error: error.message };
  return { data: data as Warranty[], error: null };
}

export async function createWarranty(input: Partial<Warranty>): Promise<{ data: Warranty | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: null, error: 'Non authentifié' };

  const { data, error } = await supabase
    .from('warranties')
    .insert({ ...input, user_id: user.id })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as Warranty, error: null };
}

export { getDaysUntilExpiry, isWarrantyExpiringSoon } from './maintenanceUtils';
