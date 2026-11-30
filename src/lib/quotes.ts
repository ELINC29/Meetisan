// API client — Devis (LOT 7-8)
import { supabase } from './supabase';
import type { Quote, QuoteItem, QuoteItemType } from '../types/booking';

export interface CreateQuoteInput {
  booking_id: string;
  client_id: string;
  description?: string;
  conditions?: string;
  warranty_description?: string;
  valid_until?: string;
  estimated_duration_hours?: number;
  discount_amount_fcfa?: number;
  items: Array<{
    item_type: QuoteItemType;
    description: string;
    quantity: number;
    unit_price_fcfa: number;
  }>;
}

export interface QuoteResult {
  quote: Quote | null;
  error: string | null;
}

export async function createQuote(input: CreateQuoteInput): Promise<QuoteResult> {
  const { data: artisan } = await supabase
    .from('artisans')
    .select('id')
    .eq('user_id', (await supabase.auth.getUser()).data.user?.id ?? '')
    .maybeSingle();

  if (!artisan) return { quote: null, error: 'Artisan introuvable' };

  const { data: quote, error: quoteError } = await supabase
    .from('quotes')
    .insert([{
      booking_id: input.booking_id,
      artisan_id: artisan.id,
      client_id: input.client_id,
      description: input.description ?? null,
      conditions: input.conditions ?? null,
      warranty_description: input.warranty_description ?? null,
      valid_until: input.valid_until ?? null,
      estimated_duration_hours: input.estimated_duration_hours ?? null,
      discount_amount_fcfa: input.discount_amount_fcfa ?? 0,
      status: 'draft',
    }])
    .select('*')
    .single();

  if (quoteError || !quote) return { quote: null, error: quoteError?.message ?? 'Erreur création devis' };

  if (input.items.length > 0) {
    const items = input.items.map((it, idx) => ({
      quote_id: quote.id,
      item_type: it.item_type,
      description: it.description,
      quantity: it.quantity,
      unit_price_fcfa: it.unit_price_fcfa,
      total_price_fcfa: Math.round(it.quantity * it.unit_price_fcfa),
      sort_order: idx,
    }));

    const { error: itemsError } = await supabase.from('quote_items').insert(items);
    if (itemsError) return { quote: null, error: itemsError.message };
  }

  const { data: full, error: fetchErr } = await supabase
    .from('quotes')
    .select('*, quote_items(*)')
    .eq('id', quote.id)
    .single();

  if (fetchErr) return { quote: null, error: fetchErr.message };
  return { quote: full as Quote, error: null };
}

export async function getQuotesByBooking(bookingId: string): Promise<{ quotes: Quote[]; error: string | null }> {
  const { data, error } = await supabase
    .from('quotes')
    .select('*, quote_items(*)')
    .eq('booking_id', bookingId)
    .order('version', { ascending: false });

  if (error) return { quotes: [], error: error.message };
  return { quotes: (data ?? []) as Quote[], error: null };
}

export async function sendQuote(quoteId: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('quotes')
    .update({ status: 'sent', sent_at: new Date().toISOString() })
    .eq('id', quoteId)
    .eq('status', 'draft');

  if (error) return { error: error.message };

  // Mettre à jour la réservation
  const { data: quote } = await supabase.from('quotes').select('booking_id').eq('id', quoteId).single();
  if (quote) {
    await supabase.from('bookings').update({ status: 'quote_sent' }).eq('id', quote.booking_id);
  }

  return { error: null };
}

export async function respondToQuote(
  quoteId: string,
  response: 'accepted' | 'rejected'
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('quotes')
    .update({ status: response, responded_at: new Date().toISOString() })
    .eq('id', quoteId)
    .eq('status', 'sent');

  if (error) return { error: error.message };

  if (response === 'accepted') {
    const { data: quote } = await supabase.from('quotes').select('booking_id').eq('id', quoteId).single();
    if (quote) {
      await supabase.from('bookings').update({ status: 'quote_accepted' }).eq('id', quote.booking_id);
    }
  }

  return { error: null };
}

export async function addQuoteItem(
  quoteId: string,
  item: { item_type: QuoteItemType; description: string; quantity: number; unit_price_fcfa: number; sort_order?: number }
): Promise<{ item: QuoteItem | null; error: string | null }> {
  const { data, error } = await supabase
    .from('quote_items')
    .insert([{
      quote_id: quoteId,
      item_type: item.item_type,
      description: item.description,
      quantity: item.quantity,
      unit_price_fcfa: item.unit_price_fcfa,
      total_price_fcfa: Math.round(item.quantity * item.unit_price_fcfa),
      sort_order: item.sort_order ?? 0,
    }])
    .select('*')
    .single();

  if (error) return { item: null, error: error.message };
  return { item: data as QuoteItem, error: null };
}

export async function getActiveQuoteForBooking(bookingId: string): Promise<QuoteResult> {
  const { data, error } = await supabase
    .from('quotes')
    .select('*, quote_items(*)')
    .eq('booking_id', bookingId)
    .in('status', ['sent', 'accepted'])
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return { quote: null, error: error.message };
  return { quote: data as Quote | null, error: null };
}

export function calculateQuoteTotals(items: Array<{ item_type: QuoteItemType; total_price_fcfa: number }>, discount: number = 0) {
  const subtotalLabor    = items.filter(i => i.item_type === 'labor').reduce((s, i) => s + i.total_price_fcfa, 0);
  const subtotalMaterial = items.filter(i => i.item_type === 'material').reduce((s, i) => s + i.total_price_fcfa, 0);
  const subtotalTravel   = items.filter(i => i.item_type === 'travel').reduce((s, i) => s + i.total_price_fcfa, 0);
  const subtotalOther    = items.filter(i => i.item_type === 'other').reduce((s, i) => s + i.total_price_fcfa, 0);
  const subtotal         = subtotalLabor + subtotalMaterial + subtotalTravel + subtotalOther;
  const total            = Math.max(0, subtotal - discount);
  return { subtotalLabor, subtotalMaterial, subtotalTravel, subtotalOther, subtotal, total };
}
