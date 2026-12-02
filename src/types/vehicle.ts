// Types Mission 011 — MEETISAN Auto (véhicules)

export type FuelType = 'petrol' | 'diesel' | 'electric' | 'hybrid' | 'other';

export interface Vehicle {
  id: string;
  user_id: string;
  brand: string;
  model: string;
  year: number | null;
  plate: string | null;
  color: string | null;
  fuel_type: FuelType | null;
  mileage_km: number | null;
  mileage_date: string | null;
  photo_url: string | null;
  is_primary: boolean;
  is_archived: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateVehicleInput {
  brand: string;
  model: string;
  year?: number;
  plate?: string;
  color?: string;
  fuel_type?: FuelType;
  mileage_km?: number;
  mileage_date?: string;
  photo_url?: string;
  is_primary?: boolean;
  notes?: string;
}

export const VEHICLE_SERVICE_TYPES = [
  'oil_change',
  'tire',
  'brake',
  'battery',
  'ac_service',
  'revision',
  'technical_check',
  'insurance',
  'registration',
] as const;

export type VehicleServiceType = (typeof VEHICLE_SERVICE_TYPES)[number];
