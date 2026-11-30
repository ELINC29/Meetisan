// LOT 7 — Moteur de recherche MEETISAN
// Recherche client-side pour le mode hors-ligne + appel RPC Supabase pour le mode connecté

import { supabase } from "./supabase";
import { normalizeText, matchProblemToCategories } from "../data/categories";

export interface ArtisanSearchResult {
  id: string;
  user_id: string;
  full_name: string;
  phone?: string;
  city: string;
  quartier?: string;
  bio?: string;
  rating_avg?: number;
  is_verified: boolean;
  verification_status: string;
  avatar_url?: string;
  is_available: boolean;
  base_price?: number;
  latitude?: number;
  longitude?: number;
  distance_km?: number;
  relevance_score?: number;
}

export interface SearchFilters {
  query?: string;
  city?: string;
  quartier?: string;
  subcategoryId?: string;
  isAvailable?: boolean;
  minRating?: number;
  maxPrice?: number;
  lat?: number;
  lon?: number;
  radiusKm?: number;
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  artisans: ArtisanSearchResult[];
  total: number;
  hasMore: boolean;
  error?: string;
}

// Recherche via la fonction RPC Supabase (pg_trgm côté serveur)
export async function searchArtisans(filters: SearchFilters): Promise<SearchResult> {
  const limit = filters.limit ?? 20;
  const offset = filters.offset ?? 0;

  const { data, error } = await supabase.rpc("search_artisans", {
    p_query:           filters.query          || null,
    p_city:            filters.city           || null,
    p_quartier:        filters.quartier       || null,
    p_subcategory_id:  filters.subcategoryId  || null,
    p_is_available:    filters.isAvailable    ?? null,
    p_min_rating:      filters.minRating      ?? null,
    p_max_price:       filters.maxPrice       ?? null,
    p_lat:             filters.lat            ?? null,
    p_lon:             filters.lon            ?? null,
    p_radius_km:       filters.radiusKm       ?? 50,
    p_limit:           limit + 1,
    p_offset:          offset
  });

  if (error) {
    return { artisans: [], total: 0, hasMore: false, error: error.message };
  }

  const rows = (data ?? []) as ArtisanSearchResult[];
  const hasMore = rows.length > limit;
  const artisans = hasMore ? rows.slice(0, limit) : rows;

  return { artisans, total: artisans.length, hasMore };
}

// Interprétation du problème décrit en langage naturel
export function interpretQuery(query: string): {
  normalizedQuery: string;
  suggestedCategories: string[];
  keywords: string[];
} {
  const normalized = normalizeText(query);
  const matched = matchProblemToCategories(query);

  return {
    normalizedQuery: normalized,
    suggestedCategories: matched.map(c => c.id),
    keywords: normalized.split(/\s+/).filter(w => w.length > 2)
  };
}

// Cache local des dernières recherches (AsyncStorage-compatible)
const HISTORY_KEY = "meetisan_search_history";
const MAX_HISTORY = 10;

export async function getSearchHistory(): Promise<string[]> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AsyncStorage = require("@react-native-async-storage/async-storage").default;
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function addToSearchHistory(query: string): Promise<void> {
  if (!query.trim()) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AsyncStorage = require("@react-native-async-storage/async-storage").default;
    const history = await getSearchHistory();
    const updated = [query, ...history.filter(q => q !== query)].slice(0, MAX_HISTORY);
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Silently ignore storage errors
  }
}

export async function clearSearchHistory(): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const AsyncStorage = require("@react-native-async-storage/async-storage").default;
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}
