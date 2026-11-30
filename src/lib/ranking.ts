// LOT 9 — Algorithme de classement des artisans
// Classement côté client pour affiner les résultats de la RPC Supabase

import { ArtisanSearchResult } from "./search";

export interface RankingWeights {
  availability: number;    // Artisan disponible maintenant
  verified: number;        // Artisan vérifié
  rating: number;          // Note moyenne
  proximity: number;       // Distance (km)
  priceValue: number;      // Rapport qualité/prix
  profileCompleteness: number; // Profil complet (bio, photo)
}

const DEFAULT_WEIGHTS: RankingWeights = {
  availability:        0.25,
  verified:            0.20,
  rating:              0.25,
  proximity:           0.15,
  priceValue:          0.05,
  profileCompleteness: 0.10,
};

export function scoreArtisan(
  artisan: ArtisanSearchResult,
  weights: RankingWeights = DEFAULT_WEIGHTS
): number {
  let score = 0;

  // Disponibilité
  if (artisan.is_available) score += weights.availability;

  // Vérification
  if (artisan.is_verified) score += weights.verified;

  // Note (normalisée sur 5)
  if (artisan.rating_avg != null) {
    score += weights.rating * (artisan.rating_avg / 5);
  }

  // Proximité : plus c'est proche, meilleur le score
  if (artisan.distance_km != null) {
    const maxRadius = 50;
    const proximity = Math.max(0, 1 - artisan.distance_km / maxRadius);
    score += weights.proximity * proximity;
  } else {
    // Pas de distance connue : score neutre
    score += weights.proximity * 0.5;
  }

  // Profil complet
  let completeness = 0;
  if (artisan.bio && artisan.bio.length > 20) completeness += 0.5;
  if (artisan.avatar_url) completeness += 0.5;
  score += weights.profileCompleteness * completeness;

  return Math.min(1, score);
}

export function rankArtisans(
  artisans: ArtisanSearchResult[],
  weights?: RankingWeights
): ArtisanSearchResult[] {
  return [...artisans].sort((a, b) => {
    const sa = scoreArtisan(a, weights);
    const sb = scoreArtisan(b, weights);
    if (Math.abs(sa - sb) < 0.01) {
      // Égalité : tri par note puis par nom
      const ratingDiff = (b.rating_avg ?? 0) - (a.rating_avg ?? 0);
      if (ratingDiff !== 0) return ratingDiff;
      return (a.full_name ?? "").localeCompare(b.full_name ?? "");
    }
    return sb - sa;
  });
}

// Regroupement par disponibilité pour l'affichage
export function groupByAvailability(artisans: ArtisanSearchResult[]): {
  available: ArtisanSearchResult[];
  unavailable: ArtisanSearchResult[];
} {
  return {
    available:   artisans.filter(a => a.is_available),
    unavailable: artisans.filter(a => !a.is_available),
  };
}
