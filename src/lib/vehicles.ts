import { supabase } from './supabase';
import type { Vehicle, CreateVehicleInput } from '../types/vehicle';

export async function getMyVehicles(): Promise<{ data: Vehicle[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('vehicles')
    .select('*')
    .eq('is_archived', false)
    .order('is_primary', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: data as Vehicle[], error: null };
}

export async function createVehicle(input: CreateVehicleInput): Promise<{ data: Vehicle | null; error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { data: null, error: 'Non authentifié' };

  const { data, error } = await supabase
    .from('vehicles')
    .insert({ ...input, user_id: user.id })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  return { data: data as Vehicle, error: null };
}

export async function updateVehicle(
  id: string,
  updates: Partial<CreateVehicleInput>
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('vehicles')
    .update(updates)
    .eq('id', id);

  return { error: error?.message ?? null };
}

export async function archiveVehicle(id: string): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('vehicles')
    .update({ is_archived: true, is_primary: false })
    .eq('id', id);

  return { error: error?.message ?? null };
}

export async function updateMileage(
  id: string,
  mileage_km: number
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('vehicles')
    .update({ mileage_km, mileage_date: new Date().toISOString().split('T')[0] })
    .eq('id', id);

  return { error: error?.message ?? null };
}
