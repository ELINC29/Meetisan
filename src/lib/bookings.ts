// API client — Réservations (LOT 3-4)
import { supabase } from './supabase';
import type {
  Booking, BookingStatus, BookingType, UrgencyLevel,
  BookingStatusHistoryEntry
} from '../types/booking';

export interface CreateBookingInput {
  artisan_id: string;
  booking_type: BookingType;
  subcategory_id?: string;
  description: string;
  address: string;
  commune?: string;
  quartier_intervention?: string;
  latitude_intervention?: number;
  longitude_intervention?: number;
  preferred_date?: string;
  preferred_time_slot?: string;
  urgency_level?: UrgencyLevel;
  budget_fcfa?: number;
  additional_notes?: string;
  is_express?: boolean;
  idempotency_key?: string;
}

export interface BookingFilters {
  status?: BookingStatus | BookingStatus[];
  booking_type?: BookingType;
  limit?: number;
  offset?: number;
}

export interface BookingsResult {
  bookings: Booking[];
  total: number;
  error: string | null;
}

export async function createBooking(input: CreateBookingInput): Promise<{ booking: Booking | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { booking: null, error: 'Non connecté' };

  const idempotencyKey = input.idempotency_key || crypto.randomUUID();

  // Vérifier idempotence
  const { data: existing } = await supabase
    .from('bookings')
    .select('id, status')
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();

  if (existing) return { booking: existing as unknown as Booking, error: null };

  const payload = {
    client_id: user.id,
    artisan_id: input.artisan_id,
    booking_type: input.booking_type,
    subcategory_id: input.subcategory_id ?? null,
    description: input.description.trim(),
    address: input.address.trim(),
    commune: input.commune ?? null,
    quartier_intervention: input.quartier_intervention ?? null,
    latitude_intervention: input.latitude_intervention ?? null,
    longitude_intervention: input.longitude_intervention ?? null,
    preferred_date: input.preferred_date ?? null,
    preferred_time_slot: input.preferred_time_slot ?? null,
    urgency_level: input.urgency_level ?? 'normal',
    budget_fcfa: input.budget_fcfa ?? null,
    additional_notes: input.additional_notes ?? null,
    is_express: input.is_express ?? (input.booking_type === 'express'),
    status: 'pending' as BookingStatus,
    idempotency_key: idempotencyKey,
  };

  const { data, error } = await supabase
    .from('bookings')
    .insert([payload])
    .select('*')
    .single();

  if (error) return { booking: null, error: error.message };
  return { booking: data as Booking, error: null };
}

export async function getClientBookings(filters: BookingFilters = {}): Promise<BookingsResult> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { bookings: [], total: 0, error: 'Non connecté' };

  let query = supabase
    .from('bookings')
    .select('*', { count: 'exact' })
    .eq('client_id', user.id)
    .order('created_at', { ascending: false });

  if (filters.status) {
    if (Array.isArray(filters.status)) {
      query = query.in('status', filters.status);
    } else {
      query = query.eq('status', filters.status);
    }
  }
  if (filters.booking_type) query = query.eq('booking_type', filters.booking_type);
  if (filters.limit)  query = query.limit(filters.limit);
  if (filters.offset) query = query.range(filters.offset, (filters.offset + (filters.limit ?? 20)) - 1);

  const { data, error, count } = await query;
  if (error) return { bookings: [], total: 0, error: error.message };
  return { bookings: (data ?? []) as Booking[], total: count ?? 0, error: null };
}

export async function getArtisanBookings(artisanId: string, filters: BookingFilters = {}): Promise<BookingsResult> {
  let query = supabase
    .from('bookings')
    .select('*', { count: 'exact' })
    .eq('artisan_id', artisanId)
    .order('created_at', { ascending: false });

  if (filters.status) {
    if (Array.isArray(filters.status)) {
      query = query.in('status', filters.status);
    } else {
      query = query.eq('status', filters.status);
    }
  }
  if (filters.booking_type) query = query.eq('booking_type', filters.booking_type);
  if (filters.limit)  query = query.limit(filters.limit);
  if (filters.offset) query = query.range(filters.offset, (filters.offset + (filters.limit ?? 20)) - 1);

  const { data, error, count } = await query;
  if (error) return { bookings: [], total: 0, error: error.message };
  return { bookings: (data ?? []) as Booking[], total: count ?? 0, error: null };
}

export async function updateBookingStatus(
  bookingId: string,
  newStatus: BookingStatus,
  reason?: string
): Promise<{ error: string | null }> {
  const update: Record<string, unknown> = { status: newStatus };
  if (reason) update.cancellation_reason = reason;

  const { error } = await supabase
    .from('bookings')
    .update(update)
    .eq('id', bookingId);

  if (error) return { error: error.message };
  return { error: null };
}

export async function getBookingById(bookingId: string): Promise<{ booking: Booking | null; error: string | null }> {
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle();

  if (error) return { booking: null, error: error.message };
  return { booking: data as Booking | null, error: null };
}

export async function getBookingStatusHistory(bookingId: string): Promise<{ history: BookingStatusHistoryEntry[]; error: string | null }> {
  const { data, error } = await supabase
    .from('booking_status_history')
    .select('*')
    .eq('booking_id', bookingId)
    .order('created_at', { ascending: true });

  if (error) return { history: [], error: error.message };
  return { history: (data ?? []) as BookingStatusHistoryEntry[], error: null };
}

export async function checkArtisanAvailability(
  artisanId: string,
  date: string,
  timeSlot?: string
): Promise<{ isAvailable: boolean; error: string | null }> {
  const dateObj = new Date(date);
  const dayOfWeek = dateObj.getDay();

  const { data: schedule } = await supabase
    .from('artisan_schedules')
    .select('*')
    .eq('artisan_id', artisanId)
    .eq('day_of_week', dayOfWeek)
    .eq('is_active', true)
    .maybeSingle();

  if (!schedule) return { isAvailable: false, error: null };

  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const { data: unavail } = await supabase
    .from('artisan_unavailability')
    .select('id')
    .eq('artisan_id', artisanId)
    .lt('start_at', endOfDay.toISOString())
    .gt('end_at', startOfDay.toISOString())
    .limit(1);

  if (unavail && unavail.length > 0) return { isAvailable: false, error: null };

  return { isAvailable: true, error: null };
}
