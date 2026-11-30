// Référentiel géographique ivoirien MEETISAN
// LOT 2 — Mission 007 — Source unique de vérité géographique
// Remplace les listes hardcodées dans home.tsx et edit-profile.tsx

export type LocationType =
  | "pays"
  | "district"
  | "region"
  | "departement"
  | "ville"
  | "commune"
  | "quartier"
  | "localite";

export interface GeoLocation {
  id: string;
  type: LocationType;
  name: string;
  slug: string;
  parentId: string | null;
  // Coordonnées indicatives du centre géographique (sources publiques)
  latitude?: number;
  longitude?: number;
  aliases?: string[];
  isActive: boolean;
  displayOrder: number;
}

// ─── PAYS ───────────────────────────────────────────────────────────────────
export const PAYS: GeoLocation[] = [
  {
    id: "ci",
    type: "pays",
    name: "Côte d'Ivoire",
    slug: "cote-divoire",
    parentId: null,
    latitude: 7.5399,
    longitude: -5.5471,
    aliases: ["CI", "Ivory Coast"],
    isActive: true,
    displayOrder: 1
  }
];

// ─── DISTRICTS ──────────────────────────────────────────────────────────────
export const DISTRICTS: GeoLocation[] = [
  {
    id: "district-abidjan",
    type: "district",
    name: "District Autonome d'Abidjan",
    slug: "district-abidjan",
    parentId: "ci",
    latitude: 5.3600,
    longitude: -4.0083,
    aliases: ["Grand Abidjan", "Abidjan"],
    isActive: true,
    displayOrder: 1
  },
  {
    id: "district-yamoussoukro",
    type: "district",
    name: "District Autonome de Yamoussoukro",
    slug: "district-yamoussoukro",
    parentId: "ci",
    latitude: 6.8276,
    longitude: -5.2893,
    isActive: true,
    displayOrder: 2
  },
  {
    id: "district-bas-sassandra",
    type: "district",
    name: "District du Bas-Sassandra",
    slug: "district-bas-sassandra",
    parentId: "ci",
    isActive: true,
    displayOrder: 3
  },
  {
    id: "district-vallee-bandama",
    type: "district",
    name: "District de la Vallée du Bandama",
    slug: "district-vallee-bandama",
    parentId: "ci",
    isActive: true,
    displayOrder: 4
  }
];

// ─── COMMUNES D'ABIDJAN (Grand Abidjan) ─────────────────────────────────────
export const COMMUNES_ABIDJAN: GeoLocation[] = [
  {
    id: "commune-cocody",
    type: "commune",
    name: "Cocody",
    slug: "cocody",
    parentId: "district-abidjan",
    latitude: 5.3680,
    longitude: -3.9671,
    isActive: true,
    displayOrder: 1
  },
  {
    id: "commune-yopougon",
    type: "commune",
    name: "Yopougon",
    slug: "yopougon",
    parentId: "district-abidjan",
    latitude: 5.3561,
    longitude: -4.0802,
    isActive: true,
    displayOrder: 2
  },
  {
    id: "commune-abobo",
    type: "commune",
    name: "Abobo",
    slug: "abobo",
    parentId: "district-abidjan",
    latitude: 5.4221,
    longitude: -4.0100,
    isActive: true,
    displayOrder: 3
  },
  {
    id: "commune-adjame",
    type: "commune",
    name: "Adjamé",
    slug: "adjame",
    parentId: "district-abidjan",
    latitude: 5.3697,
    longitude: -4.0229,
    isActive: true,
    displayOrder: 4
  },
  {
    id: "commune-plateau",
    type: "commune",
    name: "Plateau",
    slug: "plateau",
    parentId: "district-abidjan",
    latitude: 5.3202,
    longitude: -4.0168,
    isActive: true,
    displayOrder: 5
  },
  {
    id: "commune-marcory",
    type: "commune",
    name: "Marcory",
    slug: "marcory",
    parentId: "district-abidjan",
    latitude: 5.3011,
    longitude: -3.9981,
    isActive: true,
    displayOrder: 6
  },
  {
    id: "commune-treichville",
    type: "commune",
    name: "Treichville",
    slug: "treichville",
    parentId: "district-abidjan",
    latitude: 5.2978,
    longitude: -4.0127,
    isActive: true,
    displayOrder: 7
  },
  {
    id: "commune-koumassi",
    type: "commune",
    name: "Koumassi",
    slug: "koumassi",
    parentId: "district-abidjan",
    latitude: 5.2967,
    longitude: -3.9719,
    isActive: true,
    displayOrder: 8
  },
  {
    id: "commune-port-bouet",
    type: "commune",
    name: "Port-Bouët",
    slug: "port-bouet",
    parentId: "district-abidjan",
    latitude: 5.2592,
    longitude: -3.9341,
    isActive: true,
    displayOrder: 9
  },
  {
    id: "commune-attecoube",
    type: "commune",
    name: "Attécoubé",
    slug: "attecoube",
    parentId: "district-abidjan",
    latitude: 5.3511,
    longitude: -4.0442,
    isActive: true,
    displayOrder: 10
  },
  {
    id: "commune-bingerville",
    type: "commune",
    name: "Bingerville",
    slug: "bingerville",
    parentId: "district-abidjan",
    latitude: 5.3494,
    longitude: -3.8853,
    isActive: true,
    displayOrder: 11
  },
  {
    id: "commune-anyama",
    type: "commune",
    name: "Anyama",
    slug: "anyama",
    parentId: "district-abidjan",
    latitude: 5.5000,
    longitude: -4.0500,
    isActive: true,
    displayOrder: 12
  },
  {
    id: "commune-songon",
    type: "commune",
    name: "Songon",
    slug: "songon",
    parentId: "district-abidjan",
    latitude: 5.3833,
    longitude: -4.2167,
    isActive: true,
    displayOrder: 13
  },
  {
    id: "commune-grand-bassam",
    type: "commune",
    name: "Grand-Bassam",
    slug: "grand-bassam",
    parentId: "district-abidjan",
    latitude: 5.1992,
    longitude: -3.7472,
    isActive: true,
    displayOrder: 14
  }
];

// ─── QUARTIERS de Cocody ──────────────────────────────────────────────────
export const QUARTIERS_COCODY: GeoLocation[] = [
  { id: "q-angre", type: "quartier", name: "Angré", slug: "angre", parentId: "commune-cocody", isActive: true, displayOrder: 1 },
  { id: "q-2plateaux", type: "quartier", name: "2 Plateaux", slug: "2-plateaux", parentId: "commune-cocody", aliases: ["Deux Plateaux", "Les Plateaux"], isActive: true, displayOrder: 2 },
  { id: "q-riviera", type: "quartier", name: "Riviera", slug: "riviera", parentId: "commune-cocody", isActive: true, displayOrder: 3 },
  { id: "q-cocody-centre", type: "quartier", name: "Cocody Centre", slug: "cocody-centre", parentId: "commune-cocody", isActive: true, displayOrder: 4 },
  { id: "q-danga", type: "quartier", name: "Danga", slug: "danga", parentId: "commune-cocody", isActive: true, displayOrder: 5 },
  { id: "q-palmeraie", type: "quartier", name: "Palmeraie", slug: "palmeraie", parentId: "commune-cocody", isActive: true, displayOrder: 6 },
  { id: "q-williamsville", type: "quartier", name: "Williamsville", slug: "williamsville", parentId: "commune-cocody", isActive: true, displayOrder: 7 }
];

// ─── QUARTIERS de Yopougon ───────────────────────────────────────────────
export const QUARTIERS_YOPOUGON: GeoLocation[] = [
  { id: "q-siporex", type: "quartier", name: "Siporex", slug: "siporex", parentId: "commune-yopougon", isActive: true, displayOrder: 1 },
  { id: "q-wassakara", type: "quartier", name: "Wassakara", slug: "wassakara", parentId: "commune-yopougon", isActive: true, displayOrder: 2 },
  { id: "q-toits-rouges", type: "quartier", name: "Toits Rouges", slug: "toits-rouges", parentId: "commune-yopougon", isActive: true, displayOrder: 3 },
  { id: "q-kouté", type: "quartier", name: "Kouté", slug: "koute", parentId: "commune-yopougon", isActive: true, displayOrder: 4 },
  { id: "q-niangon", type: "quartier", name: "Niangon", slug: "niangon", parentId: "commune-yopougon", isActive: true, displayOrder: 5 },
  { id: "q-selmer", type: "quartier", name: "Selmer", slug: "selmer", parentId: "commune-yopougon", isActive: true, displayOrder: 6 }
];

// ─── VILLES SECONDAIRES ─────────────────────────────────────────────────────
export const VILLES_SECONDAIRES: GeoLocation[] = [
  { id: "ville-bouake", type: "ville", name: "Bouaké", slug: "bouake", parentId: "district-vallee-bandama", latitude: 7.6906, longitude: -5.0303, isActive: true, displayOrder: 1 },
  { id: "ville-yamoussoukro", type: "ville", name: "Yamoussoukro", slug: "yamoussoukro", parentId: "district-yamoussoukro", latitude: 6.8276, longitude: -5.2893, isActive: true, displayOrder: 2 },
  { id: "ville-daloa", type: "ville", name: "Daloa", slug: "daloa", parentId: "ci", latitude: 6.8742, longitude: -6.4502, isActive: true, displayOrder: 3 },
  { id: "ville-san-pedro", type: "ville", name: "San-Pédro", slug: "san-pedro", parentId: "district-bas-sassandra", latitude: 4.7489, longitude: -6.6361, isActive: true, displayOrder: 4 },
  { id: "ville-korhogo", type: "ville", name: "Korhogo", slug: "korhogo", parentId: "ci", latitude: 9.4580, longitude: -5.6294, isActive: true, displayOrder: 5 },
  { id: "ville-man", type: "ville", name: "Man", slug: "man", parentId: "ci", latitude: 7.4126, longitude: -7.5536, isActive: true, displayOrder: 6 },
  { id: "ville-gagnoa", type: "ville", name: "Gagnoa", slug: "gagnoa", parentId: "ci", latitude: 6.1322, longitude: -5.9502, isActive: true, displayOrder: 7 }
];

// ─── INDEX CONSOLIDÉ ────────────────────────────────────────────────────────

export const ALL_LOCATIONS: GeoLocation[] = [
  ...PAYS,
  ...DISTRICTS,
  ...COMMUNES_ABIDJAN,
  ...QUARTIERS_COCODY,
  ...QUARTIERS_YOPOUGON,
  ...VILLES_SECONDAIRES
];

// Pour rétrocompatibilité avec home.tsx et edit-profile.tsx
export const VILLES_LEGACY = [
  "Abidjan",
  "Bouaké",
  "Yamoussoukro",
  "Daloa",
  "San-Pédro",
  "Korhogo",
  "Man",
  "Gagnoa"
];

export const QUARTIERS_PAR_VILLE_LEGACY: Record<string, string[]> = {
  Abidjan: COMMUNES_ABIDJAN.map(c => c.name),
  Bouaké: ["Belleville", "Air France", "N'Gattakro", "Sokoura"],
  Yamoussoukro: ["Centre", "Dioulakro", "Morofé", "Habitat"],
  Daloa: ["Centre", "Lobia", "Orly", "Tazibouo"],
  "San-Pédro": ["Centre", "Bardo", "Cité", "Palmeraie"],
  Korhogo: ["Centre", "Koko", "Sorokarta"],
  Man: ["Centre", "Libreville", "Domoraud"],
  Gagnoa: ["Centre", "Dioulabougou", "Gnagbodougnoa"]
};

// ─── UTILITAIRES ────────────────────────────────────────────────────────────

export function getCommunes(): GeoLocation[] {
  return COMMUNES_ABIDJAN.filter(c => c.isActive).sort((a, b) => a.displayOrder - b.displayOrder);
}

export function getVilles(): GeoLocation[] {
  const abidjan: GeoLocation = { id: "district-abidjan", type: "district" as const, name: "Abidjan", slug: "abidjan", parentId: "ci", isActive: true, displayOrder: 0 };
  return [abidjan, ...VILLES_SECONDAIRES.filter(v => v.isActive)].sort((a, b) => a.displayOrder - b.displayOrder);
}

export function getQuartiersByCommune(communeId: string): GeoLocation[] {
  return ALL_LOCATIONS
    .filter(l => l.type === "quartier" && l.parentId === communeId && l.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export function findLocationByName(name: string): GeoLocation | undefined {
  const normalized = name.toLowerCase().trim();
  return ALL_LOCATIONS.find(l =>
    l.name.toLowerCase() === normalized ||
    l.slug === normalized ||
    (l.aliases ?? []).some(a => a.toLowerCase() === normalized)
  );
}

export function getLocationPath(locationId: string): GeoLocation[] {
  const path: GeoLocation[] = [];
  let current = ALL_LOCATIONS.find(l => l.id === locationId);
  while (current) {
    path.unshift(current);
    current = current.parentId
      ? ALL_LOCATIONS.find(l => l.id === current!.parentId)
      : undefined;
  }
  return path;
}

// Calcul de distance entre deux coordonnées (formule Haversine, km)
export function haversineDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const SEARCH_RADII_KM = [1, 3, 5, 10, 20, 50] as const;
export type SearchRadius = typeof SEARCH_RADII_KM[number];
