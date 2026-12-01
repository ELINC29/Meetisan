import { supabase } from './supabase';
import type { Home, CreateHomeInput, HomeEquipment, CreateEquipmentInput, HomeSummary } from '../types/home';

// ── Logements ────────────────────────────────────────────────────────────────

export async function getMyHomes(): Promise<{ data: Home[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('homes')
    .select('*')
    .eq('is_archived', false)
    .order('is_primary', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: data as Home[], error: null };
}

export async function createHome(input: CreateHomeInput): Promise<{ data: Home | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: null, error: 'Non authentifié' };

  // Si is_primary, retirer l'ancien logement principal
  if (input.is_primary) {
    await supabase
      .from('homes')
      .update({ is_primary: false })
      .eq('user_id', user.id)
      .eq('is_primary', true);
  }

  const { data, error } = await supabase
    .from('homes')
    .insert({ ...input, user_id: user.id })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as Home, error: null };
}

export async function updateHome(
  id: string,
  updates: Partial<CreateHomeInput>
): Promise<{ error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Non authentifié' };

  if (updates.is_primary) {
    await supabase
      .from('homes')
      .update({ is_primary: false })
      .eq('user_id', user.id)
      .eq('is_primary', true)
      .neq('id', id);
  }

  const { error } = await supabase
    .from('homes')
    .update(updates)
    .eq('id', id)
    .eq('user_id', user.id);

  return { error: error?.message ?? null };
}

export async function archiveHome(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('homes')
    .update({ is_archived: true, is_primary: false })
    .eq('id', id);

  return { error: error?.message ?? null };
}

export async function getHomeSummary(homeId: string): Promise<{ data: HomeSummary | null; error: string | null }> {
  const { data, error } = await supabase.rpc('get_home_summary', { p_home_id: homeId });
  if (error) return { data: null, error: error.message };
  return { data: data as HomeSummary, error: null };
}

// ── Équipements ──────────────────────────────────────────────────────────────

export async function getMyEquipments(homeId?: string): Promise<{ data: HomeEquipment[] | null; error: string | null }> {
  let query = supabase
    .from('home_equipments')
    .select('*')
    .eq('is_archived', false)
    .order('created_at', { ascending: false });

  if (homeId) {
    query = query.eq('home_id', homeId);
  }

  const { data, error } = await query;
  if (error) return { data: null, error: error.message };
  return { data: data as HomeEquipment[], error: null };
}

export async function createEquipment(input: CreateEquipmentInput): Promise<{ data: HomeEquipment | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: null, error: 'Non authentifié' };

  const { data, error } = await supabase
    .from('home_equipments')
    .insert({ ...input, user_id: user.id })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as HomeEquipment, error: null };
}

export async function archiveEquipment(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('home_equipments')
    .update({ is_archived: true })
    .eq('id', id);

  return { error: error?.message ?? null };
}
