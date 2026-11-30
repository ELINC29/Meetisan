// API client — Interventions (LOTs 9-11)
import { supabase } from './supabase';
import type { Intervention, PaymentDeclaration, BookingAmendment } from '../types/booking';

export interface InterventionResult {
  intervention: Intervention | null;
  error: string | null;
}

export async function createIntervention(
  bookingId: string,
  scheduledAt?: string
): Promise<InterventionResult> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { intervention: null, error: 'Non connecté' };

  const { data: artisan } = await supabase
    .from('artisans').select('id').eq('user_id', user.id).maybeSingle();
  if (!artisan) return { intervention: null, error: 'Artisan introuvable' };

  const { data: booking } = await supabase
    .from('bookings').select('client_id').eq('id', bookingId).maybeSingle();
  if (!booking) return { intervention: null, error: 'Réservation introuvable' };

  const { data, error } = await supabase
    .from('interventions')
    .insert([{
      booking_id: bookingId,
      artisan_id: artisan.id,
      client_id: booking.client_id,
      status: 'scheduled',
      scheduled_at: scheduledAt ?? null,
    }])
    .select('*')
    .single();

  if (error) return { intervention: null, error: error.message };
  return { intervention: data as Intervention, error: null };
}

export async function getInterventionByBooking(bookingId: string): Promise<InterventionResult> {
  const { data, error } = await supabase
    .from('interventions')
    .select('*')
    .eq('booking_id', bookingId)
    .maybeSingle();

  if (error) return { intervention: null, error: error.message };
  return { intervention: data as Intervention | null, error: null };
}

export async function updateInterventionStatus(
  interventionId: string,
  newStatus: Intervention['status'],
  extra?: Partial<Pick<Intervention, 'artisan_notes' | 'client_notes' | 'dispute_reason'>>
): Promise<{ error: string | null }> {
  const update: Record<string, unknown> = { status: newStatus };
  if (extra?.artisan_notes) update.artisan_notes = extra.artisan_notes;
  if (extra?.client_notes) update.client_notes = extra.client_notes;
  if (extra?.dispute_reason) update.dispute_reason = extra.dispute_reason;

  // Horodatages automatiques
  if (newStatus === 'on_the_way') update.artisan_departed_at = new Date().toISOString();
  if (newStatus === 'arrived') update.artisan_arrived_at = new Date().toISOString();
  if (newStatus === 'in_progress') update.work_started_at = new Date().toISOString();
  if (newStatus === 'completion_pending') update.work_ended_at = new Date().toISOString();
  if (newStatus === 'completed') update.closed_at = new Date().toISOString();

  const { error } = await supabase
    .from('interventions')
    .update(update)
    .eq('id', interventionId);

  if (error) return { error: error.message };
  return { error: null };
}

export async function requestConfirmationCode(
  interventionId: string,
  codeType: 'start' | 'end'
): Promise<{ code: string | null; error: string | null }> {
  const { data, error } = await supabase
    .rpc('generate_intervention_code', {
      p_intervention_id: interventionId,
      p_code_type: codeType,
    });

  if (error) return { code: null, error: error.message };
  return { code: data as string, error: null };
}

export async function verifyConfirmationCode(
  interventionId: string,
  codeType: 'start' | 'end',
  submittedCode: string,
  verifiedByRole: 'client' | 'artisan'
): Promise<{ success: boolean; reason?: string; error: string | null }> {
  const { data, error } = await supabase
    .rpc('verify_intervention_code', {
      p_intervention_id: interventionId,
      p_code_type: codeType,
      p_submitted_code: submittedCode,
      p_verified_by_role: verifiedByRole,
    });

  if (error) return { success: false, error: error.message };
  const result = data as { success: boolean; reason?: string };
  return { success: result.success, reason: result.reason, error: null };
}

export async function uploadInterventionPhoto(
  interventionId: string,
  bookingId: string,
  photoType: 'problem' | 'before' | 'during' | 'after' | 'document',
  fileUri: string,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
): Promise<{ path: string | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { path: null, error: 'Non connecté' };

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const path = `interventions/${interventionId}/${photoType}/${Date.now()}.${ext}`;

  const response = await fetch(fileUri);
  const blob = await response.blob();

  const { error: uploadError } = await supabase.storage
    .from('meetisan-docs')
    .upload(path, blob, { contentType: mimeType, upsert: false });

  if (uploadError) return { path: null, error: uploadError.message };

  const { error: insertError } = await supabase
    .from('intervention_photos')
    .insert([{
      intervention_id: interventionId,
      booking_id: bookingId,
      uploader_id: user.id,
      photo_type: photoType,
      storage_path: path,
      size_bytes: blob.size,
      mime_type: mimeType,
    }]);

  if (insertError) return { path: null, error: insertError.message };
  return { path, error: null };
}

export async function getSignedPhotoUrl(storagePath: string): Promise<string | null> {
  const { data } = await supabase.storage
    .from('meetisan-docs')
    .createSignedUrl(storagePath, 3600);
  return data?.signedUrl ?? null;
}

// ─── DÉCLARATIONS DE RÈGLEMENT ───────────────────────────────────────────────

export async function declarePayment(
  bookingId: string,
  amount: number,
  method: PaymentDeclaration['payment_method'],
  notes?: string
): Promise<{ declaration: PaymentDeclaration | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { declaration: null, error: 'Non connecté' };

  const { data: profile } = await supabase
    .from('profiles').select('id').eq('id', user.id).maybeSingle();
  const role: 'client' | 'artisan' = profile ? 'client' : 'artisan';

  const { data, error } = await supabase
    .from('payment_declarations')
    .insert([{
      booking_id: bookingId,
      declared_by: user.id,
      declared_role: role,
      amount_fcfa: amount,
      payment_method: method,
      notes: notes ?? null,
    }])
    .select('*')
    .single();

  if (error) return { declaration: null, error: error.message };
  return { declaration: data as PaymentDeclaration, error: null };
}

export async function confirmPayment(declarationId: string): Promise<{ error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Non connecté' };

  const { error } = await supabase
    .from('payment_declarations')
    .update({ status: 'confirmed', confirmed_by: user.id, confirmed_at: new Date().toISOString() })
    .eq('id', declarationId)
    .eq('status', 'pending');

  if (error) return { error: error.message };
  return { error: null };
}

export async function getPaymentDeclarations(bookingId: string): Promise<{ declarations: PaymentDeclaration[]; error: string | null }> {
  const { data, error } = await supabase
    .from('payment_declarations')
    .select('*')
    .eq('booking_id', bookingId)
    .order('declared_at', { ascending: false });

  if (error) return { declarations: [], error: error.message };
  return { declarations: (data ?? []) as PaymentDeclaration[], error: null };
}

// ─── AVENANTS ────────────────────────────────────────────────────────────────

export async function createAmendment(
  bookingId: string,
  reason: string,
  additionalAmount: number,
  description?: string,
  quoteId?: string
): Promise<{ amendment: BookingAmendment | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { amendment: null, error: 'Non connecté' };

  const { data, error } = await supabase
    .from('booking_amendments')
    .insert([{
      booking_id: bookingId,
      quote_id: quoteId ?? null,
      created_by: user.id,
      reason,
      additional_description: description ?? null,
      additional_amount_fcfa: additionalAmount,
    }])
    .select('*')
    .single();

  if (error) return { amendment: null, error: error.message };
  return { amendment: data as BookingAmendment, error: null };
}

export async function respondToAmendment(
  amendmentId: string,
  response: 'accepted' | 'rejected'
): Promise<{ error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Non connecté' };

  const { error } = await supabase
    .from('booking_amendments')
    .update({ status: response, responded_by: user.id, responded_at: new Date().toISOString() })
    .eq('id', amendmentId)
    .eq('status', 'pending');

  if (error) return { error: error.message };
  return { error: null };
}
