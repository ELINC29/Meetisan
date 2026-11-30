// LOT 13 — Recommandations personnalisées
// Basées sur l'historique de recherche et les favoris (côté client)
// Pas d'API ML externe — algorithme simple et respectueux de la vie privée.

import { ArtisanSearchResult, getSearchHistory, searchArtisans } from "./search";

export interface RecommendationContext {
  userId?: string;
  city?: string;
  lat?: number;
  lon?: number;
  recentSearches?: string[];
  favoriteArtisanIds?: string[];
}

export interface RecommendationResult {
  nearby: ArtisanSearchResult[];
  topRated: ArtisanSearchResult[];
  available: ArtisanSearchResult[];
}

export async function getRecommendations(
  ctx: RecommendationContext
): Promise<RecommendationResult> {
  const baseFilters = {
    city: ctx.city,
    lat: ctx.lat,
    lon: ctx.lon,
    radiusKm: ctx.lat ? 15 : 50,
    limit: 8,
  };

  // Artisans proches disponibles
  const [nearbyRes, topRatedRes, availableRes] = await Promise.all([
    searchArtisans({ ...baseFilters, isAvailable: true }),
    searchArtisans({ ...baseFilters, minRating: 4 }),
    searchArtisans({ ...baseFilters, isAvailable: true, minRating: 3.5, limit: 6 }),
  ]);

  // Dédupliquer par rapport aux favoris (ne pas re-recommander ce qu'on a déjà)
  const favoriteSet = new Set(ctx.favoriteArtisanIds ?? []);

  function dedupe(list: ArtisanSearchResult[]): ArtisanSearchResult[] {
    const seen = new Set<string>();
    return list.filter(a => {
      if (seen.has(a.id)) return false;
      seen.add(a.id);
      return true;
    });
  }

  return {
    nearby:    dedupe(nearbyRes.artisans.filter(a => !favoriteSet.has(a.id))),
    topRated:  dedupe(topRatedRes.artisans.filter(a => !favoriteSet.has(a.id))),
    available: dedupe(availableRes.artisans.filter(a => !favoriteSet.has(a.id))),
  };
}

// Récupère les mots-clés depuis l'historique de recherche
export async function getSearchSuggestions(): Promise<string[]> {
  const history = await getSearchHistory();
  // Retourner les 5 plus récentes recherches non vides
  return history.filter(q => q.trim().length > 0).slice(0, 5);
}
