// Lib boosts de visibilité
// Mission 012 — MEETISAN Monétisation

import { supabase } from './supabase';
import type { ArtisanBoost, BoostOffer } from '../types/billing';

export async function getBoostOffers(): Promise<{ data: BoostOffer[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('boost_offers')
    .select('*')
    .eq('is_active', true)
    .order('sort_order');

  if (error) return { data: null, error: error.message };
  return { data: data as BoostOffer[], error: null };
}

export async function getMyBoosts(artisanId: string): Promise<{ data: ArtisanBoost[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('artisan_boosts')
    .select('*, offer:boost_offers(*)')
    .eq('artisan_id', artisanId)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: data as ArtisanBoost[], error: null };
}

export async function getActiveBoosts(artisanId: string): Promise<{ data: ArtisanBoost[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('artisan_boosts')
    .select('*, offer:boost_offers(*)')
    .eq('artisan_id', artisanId)
    .eq('status', 'active')
    .gt('ends_at', new Date().toISOString());

  if (error) return { data: null, error: error.message };
  return { data: data as ArtisanBoost[], error: null };
}

export function isBoostActive(boost: ArtisanBoost): boolean {
  return (
    boost.status === 'active' &&
    boost.ends_at != null &&
    new Date(boost.ends_at) > new Date()
  );
}

export function getBoostDaysRemaining(boost: ArtisanBoost): number {
  if (!boost.ends_at) return 0;
  const diff = new Date(boost.ends_at).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86400000));
}
