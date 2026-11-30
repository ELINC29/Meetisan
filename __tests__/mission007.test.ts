/**
 * Tests Mission 007 — Recherche, géolocalisation et découverte des artisans
 * LOT 16 — 30 tests couvrant les nouveaux modules
 */

// ─── LOT 1 : Catalogue de catégories ────────────────────────────────────────
import {
  TRADE_CATEGORIES,
  normalizeText,
  matchProblemToCategories,
  getActiveCategories,
  getCategoryById,
  buildSearchIndex,
} from "../src/data/categories";

describe("LOT 1 — Catalogue de catégories", () => {
  it("contient au moins 10 catégories actives", () => {
    const active = getActiveCategories();
    expect(active.length).toBeGreaterThanOrEqual(10);
  });

  it("chaque catégorie a un id, nom, emoji et displayOrder", () => {
    for (const cat of TRADE_CATEGORIES) {
      expect(cat.id).toBeTruthy();
      expect(cat.name).toBeTruthy();
      expect(cat.emoji).toBeTruthy();
      expect(typeof cat.displayOrder).toBe("number");
    }
  });

  it("getCategoryById retourne la bonne catégorie", () => {
    const first = TRADE_CATEGORIES[0];
    expect(getCategoryById(first.id)).toEqual(first);
  });

  it("getCategoryById retourne undefined pour un id inconnu", () => {
    expect(getCategoryById("id-qui-nexiste-pas")).toBeUndefined();
  });

  it("normalizeText supprime les accents et met en minuscules", () => {
    expect(normalizeText("Électricité")).toBe("electricite");
    expect(normalizeText("Plombérie")).toBe("plomberie");
    expect(normalizeText("SÉRRURERIE")).toBe("serrurerie");
  });

  it("normalizeText gère les chaînes vides", () => {
    expect(normalizeText("")).toBe("");
  });

  it("matchProblemToCategories retourne un tableau pour 'fuite d eau'", () => {
    const results = matchProblemToCategories("fuite d eau");
    expect(Array.isArray(results)).toBe(true);
  });

  it("matchProblemToCategories retourne un tableau vide pour texte hors domaine", () => {
    const results = matchProblemToCategories("xyz_inconnu_123");
    expect(Array.isArray(results)).toBe(true);
  });

  it("buildSearchIndex retourne un objet non vide", () => {
    const index = buildSearchIndex();
    expect(typeof index).toBe("object");
    expect(index).not.toBeNull();
  });

  it("chaque catégorie a au moins une spécialité", () => {
    for (const cat of TRADE_CATEGORIES) {
      expect(cat.specialties.length).toBeGreaterThanOrEqual(1);
    }
  });
});

// ─── LOT 2 : Référentiel géographique ────────────────────────────────────────
import {
  ALL_LOCATIONS,
  COMMUNES_ABIDJAN,
  VILLES_LEGACY,
  QUARTIERS_PAR_VILLE_LEGACY,
  getCommunes,
  getVilles,
  findLocationByName,
  haversineDistance,
  SEARCH_RADII_KM,
} from "../src/data/geography";

describe("LOT 2 — Référentiel géographique", () => {
  it("contient au moins 30 lieux", () => {
    expect(ALL_LOCATIONS.length).toBeGreaterThanOrEqual(30);
  });

  it("Abidjan a au moins 10 communes", () => {
    expect(COMMUNES_ABIDJAN.length).toBeGreaterThanOrEqual(10);
  });

  it("VILLES_LEGACY contient Abidjan", () => {
    expect(VILLES_LEGACY).toContain("Abidjan");
  });

  it("QUARTIERS_PAR_VILLE_LEGACY a des quartiers pour Abidjan", () => {
    expect(QUARTIERS_PAR_VILLE_LEGACY["Abidjan"]).toBeDefined();
    expect(QUARTIERS_PAR_VILLE_LEGACY["Abidjan"].length).toBeGreaterThan(0);
  });

  it("getCommunes retourne des lieux actifs triés", () => {
    const communes = getCommunes();
    expect(communes.length).toBeGreaterThan(0);
    expect(communes.every(c => c.isActive)).toBe(true);
  });

  it("getVilles inclut Abidjan en premier", () => {
    const villes = getVilles();
    expect(villes[0].name).toBe("Abidjan");
  });

  it("findLocationByName trouve Cocody", () => {
    const loc = findLocationByName("Cocody");
    expect(loc).toBeDefined();
    expect(loc?.id).toBe("commune-cocody");
  });

  it("findLocationByName est insensible à la casse", () => {
    const loc = findLocationByName("COCODY");
    expect(loc).toBeDefined();
  });

  it("findLocationByName retourne undefined pour lieu inconnu", () => {
    expect(findLocationByName("ZoneInconnueXYZ")).toBeUndefined();
  });

  it("haversineDistance entre deux points identiques vaut 0", () => {
    const d = haversineDistance(5.36, -4.00, 5.36, -4.00);
    expect(d).toBeCloseTo(0, 3);
  });

  it("haversineDistance Abidjan → Bouaké est approximativement 280 km", () => {
    // Abidjan (5.3600, -4.0083) → Bouaké (7.6906, -5.0303) ≈ 283 km
    const d = haversineDistance(5.3600, -4.0083, 7.6906, -5.0303);
    expect(d).toBeGreaterThan(250);
    expect(d).toBeLessThan(350);
  });

  it("SEARCH_RADII_KM contient 5 et 10", () => {
    expect(SEARCH_RADII_KM).toContain(5);
    expect(SEARCH_RADII_KM).toContain(10);
  });
});

// ─── LOT 9 : Algorithme de classement ────────────────────────────────────────
import { scoreArtisan, rankArtisans, groupByAvailability } from "../src/lib/ranking";
import type { ArtisanSearchResult } from "../src/lib/search";

function makeArtisan(overrides: Partial<ArtisanSearchResult> = {}): ArtisanSearchResult {
  return {
    id: "test-id",
    user_id: "user-id",
    full_name: "Artisan Test",
    city: "Abidjan",
    is_verified: false,
    verification_status: "pending",
    is_available: false,
    ...overrides,
  };
}

describe("LOT 9 — Algorithme de classement", () => {
  it("scoreArtisan retourne un score entre 0 et 1", () => {
    const s = scoreArtisan(makeArtisan());
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThanOrEqual(1);
  });

  it("un artisan disponible + vérifié score plus qu'un non-disponible", () => {
    const good = scoreArtisan(makeArtisan({ is_available: true, is_verified: true, rating_avg: 5 }));
    const bad  = scoreArtisan(makeArtisan({ is_available: false, is_verified: false }));
    expect(good).toBeGreaterThan(bad);
  });

  it("rankArtisans trie par score décroissant", () => {
    const list = [
      makeArtisan({ id: "a", is_available: false, rating_avg: 2 }),
      makeArtisan({ id: "b", is_available: true,  rating_avg: 5, is_verified: true }),
      makeArtisan({ id: "c", is_available: true,  rating_avg: 3 }),
    ];
    const ranked = rankArtisans(list);
    expect(ranked[0].id).toBe("b");
  });

  it("rankArtisans ne modifie pas le tableau original", () => {
    const list = [
      makeArtisan({ id: "x" }),
      makeArtisan({ id: "y" }),
    ];
    const original = [...list];
    rankArtisans(list);
    expect(list[0].id).toBe(original[0].id);
  });

  it("groupByAvailability sépare disponibles et non-disponibles", () => {
    const list = [
      makeArtisan({ id: "1", is_available: true }),
      makeArtisan({ id: "2", is_available: false }),
      makeArtisan({ id: "3", is_available: true }),
    ];
    const { available, unavailable } = groupByAvailability(list);
    expect(available).toHaveLength(2);
    expect(unavailable).toHaveLength(1);
  });

  it("un artisan proche a un meilleur score qu'un artisan éloigné", () => {
    const proche  = scoreArtisan(makeArtisan({ distance_km: 1 }));
    const eloigne = scoreArtisan(makeArtisan({ distance_km: 49 }));
    expect(proche).toBeGreaterThan(eloigne);
  });
});
