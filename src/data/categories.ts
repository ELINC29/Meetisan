// Catalogue intelligent des métiers MEETISAN
// LOT 1 — Mission 007 — Recherche intelligente
// Source unique de vérité pour catégories, spécialités, synonymes et mots-clés

export interface Specialty {
  id: string;
  name: string;
  keywords: string[];
  synonyms: string[];
  commonProblems: string[];
}

export interface TradeCategory {
  id: string;
  name: string;
  description: string;
  iconName: string;
  emoji: string;
  keywords: string[];
  synonyms: string[];
  commonProblems: string[];
  specialties: Specialty[];
  displayOrder: number;
  isActive: boolean;
}

export const TRADE_CATEGORIES: TradeCategory[] = [
  {
    id: "batiment-construction",
    name: "Bâtiment & Construction",
    description: "Travaux de gros œuvre, construction neuve et rénovation",
    iconName: "hard-hat",
    emoji: "🏗️",
    keywords: ["construction", "bâtiment", "maçon", "béton", "fondation", "mur", "toiture"],
    synonyms: ["travaux", "gros œuvre", "génie civil"],
    commonProblems: [
      "Fissures dans les murs", "Toiture qui fuit", "Dalles à couler",
      "Extension de maison", "Construction garage"
    ],
    displayOrder: 1,
    isActive: true,
    specialties: [
      {
        id: "maconnerie",
        name: "Maçonnerie",
        keywords: ["maçon", "briques", "parpaings", "béton", "coffrage"],
        synonyms: ["mur", "construction", "ciment"],
        commonProblems: ["Fissures murs", "Mur de clôture", "Fondations", "Dallage"]
      },
      {
        id: "toiture",
        name: "Toiture & Couverture",
        keywords: ["toiture", "toit", "couverture", "tuiles", "zinc", "étanchéité"],
        synonyms: ["couvreur", "charpente"],
        commonProblems: ["Toit qui fuit", "Tuiles cassées", "Étanchéité terrasse", "Charpente"]
      },
      {
        id: "carrelage",
        name: "Carrelage",
        keywords: ["carrelage", "faïence", "sol", "mosaïque", "joint"],
        synonyms: ["carreleur", "dallage"],
        commonProblems: ["Carrelage décollé", "Joint fissuré", "Pose carrelage neuf", "Sol abîmé"]
      },
      {
        id: "peinture",
        name: "Peinture",
        keywords: ["peinture", "peintre", "badigeon", "enduit", "façade"],
        synonyms: ["décoration", "revêtement"],
        commonProblems: ["Murs à repeindre", "Façade à ravaler", "Humidité sur murs", "Plafond à peindre"]
      },
      {
        id: "etancheite",
        name: "Étanchéité",
        keywords: ["étanchéité", "imperméabilisation", "bitume", "membrane", "terrasse"],
        synonyms: ["imperméabilisation", "isolation hydrique"],
        commonProblems: ["Terrasse qui fuit", "Cave humide", "Toiture plate", "Infiltrations eau"]
      }
    ]
  },
  {
    id: "plomberie",
    name: "Plomberie",
    description: "Installation et réparation de réseaux d'eau et sanitaires",
    iconName: "droplet",
    emoji: "🔧",
    keywords: ["plombier", "eau", "tuyau", "robinet", "fuite", "canalisation", "sanitaire"],
    synonyms: ["installation sanitaire", "réseau eau"],
    commonProblems: [
      "Robinet qui fuit", "Canalisation bouchée", "Chauffe-eau en panne",
      "WC bouché", "Tuyauterie à installer", "Pression eau faible"
    ],
    displayOrder: 2,
    isActive: true,
    specialties: [
      {
        id: "plomberie-generale",
        name: "Plomberie générale",
        keywords: ["tuyaux", "robinets", "joints", "flexible", "vanne"],
        synonyms: ["plombier", "installation eau"],
        commonProblems: ["Fuite robinet", "Joint à changer", "Vanne qui bloque", "Flexible cassé"]
      },
      {
        id: "sanitaire",
        name: "Sanitaires",
        keywords: ["WC", "toilettes", "lavabo", "douche", "baignoire", "évier"],
        synonyms: ["salle de bain", "installation sanitaire"],
        commonProblems: ["WC bouché", "Chasse d'eau", "Douche à installer", "Baignoire à poser"]
      },
      {
        id: "evacuation",
        name: "Évacuations & Canalisations",
        keywords: ["évacuation", "canalisation", "égout", "fosse", "regard"],
        synonyms: ["assainissement", "drainage"],
        commonProblems: ["Canalisation bouchée", "Fosse septique", "Odeurs canalisations", "Débouchage"]
      }
    ]
  },
  {
    id: "electricite",
    name: "Électricité",
    description: "Installation et dépannage électrique résidentiel et industriel",
    iconName: "zap",
    emoji: "⚡",
    keywords: ["électricien", "courant", "tableau", "disjoncteur", "câble", "prise", "interrupteur"],
    synonyms: ["installation électrique", "dépannage électrique"],
    commonProblems: [
      "Coupure de courant", "Disjoncteur qui saute", "Prise qui ne marche plus",
      "Tableau électrique à refaire", "Court-circuit", "Éclairage en panne"
    ],
    displayOrder: 3,
    isActive: true,
    specialties: [
      {
        id: "electricite-generale",
        name: "Électricité générale",
        keywords: ["câbles", "prises", "interrupteurs", "tableau", "disjoncteur"],
        synonyms: ["installation électrique"],
        commonProblems: ["Disjoncteur qui saute", "Prise en panne", "Court-circuit", "Tableau à réviser"]
      },
      {
        id: "eclairage",
        name: "Éclairage",
        keywords: ["lumière", "LED", "néon", "spot", "lustre", "ampoule", "plafonnier"],
        synonyms: ["luminaire", "éclairage intérieur"],
        commonProblems: ["Lumière clignotante", "Spot à installer", "Éclairage extérieur", "LED à poser"]
      },
      {
        id: "domotique",
        name: "Domotique & Alarme",
        keywords: ["alarme", "domotique", "caméra", "interphone", "vidéosurveillance"],
        synonyms: ["sécurité", "automatisme"],
        commonProblems: ["Alarme à installer", "Caméra surveillance", "Interphone en panne", "Portail automatique"]
      }
    ]
  },
  {
    id: "climatisation-froid",
    name: "Climatisation & Froid",
    description: "Installation, entretien et dépannage de systèmes de climatisation",
    iconName: "thermometer",
    emoji: "❄️",
    keywords: ["climatiseur", "clim", "froid", "split", "réfrigérateur", "frigidaire", "entretien"],
    synonyms: ["frigoriste", "technicien froid", "climaticien"],
    commonProblems: [
      "Climatisation en panne", "Clim qui ne refroidit plus",
      "Nettoyage climatiseur", "Gaz à recharger", "Installation split"
    ],
    displayOrder: 4,
    isActive: true,
    specialties: [
      {
        id: "clim-installation",
        name: "Installation & Pose",
        keywords: ["pose", "installation", "split", "gainable", "cassette"],
        synonyms: ["montage clim"],
        commonProblems: ["Installer climatiseur", "Déplacer clim", "Pose split system"]
      },
      {
        id: "clim-entretien",
        name: "Entretien & Dépannage",
        keywords: ["entretien", "nettoyage", "recharge gaz", "filtre", "dépannage"],
        synonyms: ["maintenance clim"],
        commonProblems: ["Nettoyage filtre", "Recharge gaz fréon", "Clim qui fuit", "Bruit anormal"]
      },
      {
        id: "refrigeration",
        name: "Réfrigération",
        keywords: ["frigo", "réfrigérateur", "congélateur", "chambre froide", "vitrine"],
        synonyms: ["froid industriel"],
        commonProblems: ["Frigo qui ne refroidit pas", "Congélateur en panne", "Chambre froide"]
      }
    ]
  },
  {
    id: "menuiserie",
    name: "Menuiserie",
    description: "Fabrication et installation de menuiseries bois, aluminium et PVC",
    iconName: "tool",
    emoji: "🪚",
    keywords: ["menuisier", "bois", "porte", "fenêtre", "placard", "meuble", "aluminium"],
    synonyms: ["charpentier", "ébéniste", "menuiserie bois"],
    commonProblems: [
      "Porte qui ferme mal", "Fenêtre cassée", "Placard à fabriquer",
      "Parquet à poser", "Escalier à refaire", "Meubles sur mesure"
    ],
    displayOrder: 5,
    isActive: true,
    specialties: [
      {
        id: "menuiserie-bois",
        name: "Menuiserie bois",
        keywords: ["bois", "parquet", "escalier", "charpente", "lambris"],
        synonyms: ["ébéniste", "charpentier bois"],
        commonProblems: ["Parquet à poser", "Escalier en bois", "Plafond lambris", "Meubles bois"]
      },
      {
        id: "menuiserie-alu-pvc",
        name: "Menuiserie aluminium & PVC",
        keywords: ["aluminium", "alu", "PVC", "vitrage", "double vitrage"],
        synonyms: ["menuisier alu"],
        commonProblems: ["Fenêtre alu", "Porte d'entrée", "Véranda", "Store banne"]
      },
      {
        id: "serrurerie",
        name: "Serrurerie",
        keywords: ["serrure", "clé", "verrou", "porte blindée", "ouverture", "serrurier"],
        synonyms: ["serrurier", "ouverture porte"],
        commonProblems: ["Clé cassée dans serrure", "Porte bloquée", "Serrure à changer", "Clé perdue"]
      }
    ]
  },
  {
    id: "mecanique-auto",
    name: "Mécanique automobile",
    description: "Réparation et entretien de véhicules",
    iconName: "truck",
    emoji: "🚗",
    keywords: ["mécanicien", "voiture", "auto", "moto", "véhicule", "moteur", "panne"],
    synonyms: ["garagiste", "carrossier", "auto"],
    commonProblems: [
      "Voiture en panne", "Moteur qui chauffe", "Embrayage à changer",
      "Freins à refaire", "Pneu crevé", "Batterie déchargée", "Vidange"
    ],
    displayOrder: 6,
    isActive: true,
    specialties: [
      {
        id: "mecanique-generale",
        name: "Mécanique générale",
        keywords: ["moteur", "boîte vitesse", "embrayage", "suspension", "freins"],
        synonyms: ["mécanicien auto"],
        commonProblems: ["Moteur en panne", "Embrayage", "Freins", "Vidange huile"]
      },
      {
        id: "carrosserie",
        name: "Carrosserie & Peinture auto",
        keywords: ["carrosserie", "tôlerie", "peinture auto", "choc", "cabosser"],
        synonyms: ["carrossier"],
        commonProblems: ["Carrosserie cabossée", "Rayures", "Rouille", "Accident"]
      },
      {
        id: "electricite-auto",
        name: "Électricité automobile",
        keywords: ["batterie", "alternateur", "démarreur", "voyant", "diagnostic"],
        synonyms: ["électricien auto"],
        commonProblems: ["Batterie faible", "Voyant allumé", "Tableau de bord", "Climatisation auto"]
      }
    ]
  },
  {
    id: "electromenager",
    name: "Électroménager",
    description: "Réparation d'appareils électroménagers",
    iconName: "settings",
    emoji: "🔌",
    keywords: ["électroménager", "machine à laver", "lave-linge", "sèche-linge", "four", "micro-onde"],
    synonyms: ["technicien électroménager", "réparateur"],
    commonProblems: [
      "Machine à laver en panne", "Lave-vaisselle qui fuit",
      "Four qui ne chauffe plus", "Réfrigérateur cassé"
    ],
    displayOrder: 7,
    isActive: true,
    specialties: [
      {
        id: "lavage",
        name: "Machines à laver",
        keywords: ["machine à laver", "lave-linge", "centrifugeuse", "essorage"],
        synonyms: ["technicien lave-linge"],
        commonProblems: ["Machine ne tourne pas", "Fuite eau", "Tambour bloqué", "Vidange"]
      },
      {
        id: "cuisson",
        name: "Appareils de cuisson",
        keywords: ["four", "cuisinière", "micro-ondes", "plaque", "gazinière"],
        synonyms: ["technicien cuisson"],
        commonProblems: ["Four cassé", "Plaque qui ne chauffe pas", "Micro-ondes", "Gazinière"]
      }
    ]
  },
  {
    id: "informatique-reseaux",
    name: "Informatique & Réseaux",
    description: "Dépannage informatique, installation réseau et maintenance",
    iconName: "monitor",
    emoji: "💻",
    keywords: ["informatique", "ordinateur", "réseau", "wifi", "internet", "imprimante", "virus"],
    synonyms: ["technicien informatique", "informaticien", "dépanneur PC"],
    commonProblems: [
      "Ordinateur lent", "Virus informatique", "Internet qui ne marche pas",
      "Imprimante en panne", "Données perdues", "Windows à réinstaller"
    ],
    displayOrder: 8,
    isActive: true,
    specialties: [
      {
        id: "depannage-pc",
        name: "Dépannage PC & Mac",
        keywords: ["ordinateur", "PC", "Mac", "laptop", "écran", "clavier"],
        synonyms: ["technicien PC", "dépanneur informatique"],
        commonProblems: ["Ordinateur lent", "Virus", "Windows planté", "Disque dur", "Mémoire"]
      },
      {
        id: "reseaux-wifi",
        name: "Réseaux & WiFi",
        keywords: ["réseau", "wifi", "routeur", "switch", "câble réseau", "internet"],
        synonyms: ["technicien réseau", "installateur réseau"],
        commonProblems: ["WiFi faible", "Routeur à configurer", "Réseau d'entreprise", "Câblage réseau"]
      },
      {
        id: "cctv-securite",
        name: "CCTV & Sécurité réseau",
        keywords: ["caméra", "CCTV", "NVR", "surveillance", "biométrie", "contrôle accès"],
        synonyms: ["installateur caméra", "vidéosurveillance"],
        commonProblems: ["Caméras à installer", "NVR en panne", "Accès à distance", "Enregistrement"]
      }
    ]
  },
  {
    id: "jardinage-entretien",
    name: "Jardinage & Entretien extérieur",
    description: "Entretien des espaces verts, jardins et extérieurs",
    iconName: "scissors",
    emoji: "🌿",
    keywords: ["jardinier", "jardin", "gazon", "tonte", "taille", "arrosage", "extérieur"],
    synonyms: ["paysagiste", "espaces verts"],
    commonProblems: [
      "Gazon à tondre", "Haie à tailler", "Jardin à entretenir",
      "Arbre à élaguer", "Désherbage", "Création jardin"
    ],
    displayOrder: 9,
    isActive: true,
    specialties: [
      {
        id: "entretien-jardin",
        name: "Entretien jardin",
        keywords: ["tonte", "taille", "désherbage", "gazon", "haie"],
        synonyms: ["jardinier"],
        commonProblems: ["Tonte gazon", "Haie à tailler", "Désherbage", "Arrosage"]
      },
      {
        id: "amenagement-exterieur",
        name: "Aménagement extérieur",
        keywords: ["paysagiste", "allée", "terrasse", "bassin", "clôture"],
        synonyms: ["paysagiste"],
        commonProblems: ["Terrasse à créer", "Allée à paver", "Bassin", "Clôture jardin"]
      }
    ]
  },
  {
    id: "nettoyage",
    name: "Nettoyage & Entretien",
    description: "Services de nettoyage professionnel résidentiel et commercial",
    iconName: "wind",
    emoji: "🧹",
    keywords: ["nettoyage", "ménage", "nettoyant", "désinfection", "vitres", "moquette"],
    synonyms: ["femme de ménage", "agent d'entretien", "nettoyeur"],
    commonProblems: [
      "Nettoyage après travaux", "Ménage régulier", "Nettoyage de fin de bail",
      "Désinfection", "Nettoyage industriel"
    ],
    displayOrder: 10,
    isActive: true,
    specialties: [
      {
        id: "menage-domicile",
        name: "Ménage à domicile",
        keywords: ["ménage", "entretien", "maison", "appartement"],
        synonyms: ["femme de ménage", "aide ménagère"],
        commonProblems: ["Ménage régulier", "Grand ménage", "Repassage", "Vitrerie"]
      },
      {
        id: "nettoyage-pro",
        name: "Nettoyage professionnel",
        keywords: ["nettoyage industriel", "bureau", "commerce", "désinfection", "auto-laveuse"],
        synonyms: ["société nettoyage", "nettoyage commercial"],
        commonProblems: ["Nettoyage bureaux", "Après-chantier", "Désinfection COVID", "Karcher façade"]
      }
    ]
  },
  {
    id: "electronique",
    name: "Électronique & Dépannage",
    description: "Réparation d'appareils électroniques et de téléphonie",
    iconName: "smartphone",
    emoji: "📱",
    keywords: ["téléphone", "smartphone", "tablette", "écran cassé", "electronique", "TV", "télévision"],
    synonyms: ["réparateur téléphone", "technicien électronique"],
    commonProblems: [
      "Écran de téléphone cassé", "Téléphone ne charge plus", "Télévision en panne",
      "Tablette cassée", "Home cinéma"
    ],
    displayOrder: 11,
    isActive: true,
    specialties: [
      {
        id: "telephonie",
        name: "Téléphonie mobile",
        keywords: ["smartphone", "iPhone", "Samsung", "écran", "batterie", "charge"],
        synonyms: ["réparateur téléphone"],
        commonProblems: ["Écran cassé", "Batterie morte", "Ne charge plus", "Caméra cassée"]
      },
      {
        id: "tv-audiovisuel",
        name: "TV & Audiovisuel",
        keywords: ["télévision", "TV", "décodeur", "parabole", "home cinéma", "son"],
        synonyms: ["technicien TV", "antenniste"],
        commonProblems: ["TV en panne", "Décodeur DSTV", "Parabole à orienter", "Son coupé"]
      }
    ]
  },
  {
    id: "soudure",
    name: "Soudure & Ferronnerie",
    description: "Travaux de soudure, ferronnerie et métallerie",
    iconName: "flame",
    emoji: "🔥",
    keywords: ["soudeur", "soudure", "ferronnerie", "métal", "grille", "portail", "garde-corps"],
    synonyms: ["ferronnier", "métallier", "soudeur TIG MIG"],
    commonProblems: [
      "Portail à fabriquer", "Grille de sécurité", "Rampe escalier",
      "Soudure de réparation", "Garde-corps balcon"
    ],
    displayOrder: 12,
    isActive: true,
    specialties: [
      {
        id: "soudure-generale",
        name: "Soudure générale",
        keywords: ["soudure TIG", "MIG", "chalumeau", "électrode", "inox", "acier"],
        synonyms: ["soudeur"],
        commonProblems: ["Soudure cassée", "Réparation métal", "Structure métallique"]
      },
      {
        id: "ferronnerie",
        name: "Ferronnerie & Portails",
        keywords: ["portail", "grille", "garde-corps", "clôture métallique", "escalier métal"],
        synonyms: ["ferronnier", "métallier"],
        commonProblems: ["Portail à fabriquer", "Grille de fenêtre", "Rampe escalier", "Clôture"]
      }
    ]
  },
  {
    id: "autres-services",
    name: "Autres services",
    description: "Autres services techniques et artisanaux",
    iconName: "more-horizontal",
    emoji: "🧰",
    keywords: ["service", "artisan", "bricolage", "réparation", "installation"],
    synonyms: ["bricoleur", "homme à tout faire"],
    commonProblems: ["Petits travaux divers", "Montage de meubles", "Déménagement"],
    displayOrder: 18,
    isActive: true,
    specialties: [
      {
        id: "bricolage-general",
        name: "Bricolage général",
        keywords: ["bricolage", "petits travaux", "montage", "réparation"],
        synonyms: ["homme à tout faire", "touche-à-tout"],
        commonProblems: ["Montage de meubles", "Petites réparations", "Installation d'accessoires"]
      }
    ]
  }
];

// Index par mot-clé pour la recherche rapide
export type SearchIndex = Map<string, string[]>; // keyword -> category ids

export function buildSearchIndex(): SearchIndex {
  const index = new Map<string, string[]>();

  const addToIndex = (keyword: string, categoryId: string) => {
    const normalized = normalizeText(keyword);
    if (!index.has(normalized)) index.set(normalized, []);
    index.get(normalized)!.push(categoryId);
  };

  for (const cat of TRADE_CATEGORIES) {
    addToIndex(cat.name, cat.id);
    cat.keywords.forEach(k => addToIndex(k, cat.id));
    cat.synonyms.forEach(s => addToIndex(s, cat.id));
    cat.commonProblems.forEach(p => addToIndex(p, cat.id));
    cat.specialties.forEach(sp => {
      addToIndex(sp.name, cat.id);
      sp.keywords.forEach(k => addToIndex(k, cat.id));
      sp.synonyms.forEach(s => addToIndex(s, cat.id));
      sp.commonProblems.forEach(p => addToIndex(p, cat.id));
    });
  }

  return index;
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // remove accents
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Trouver les catégories correspondant à un problème décrit
export function matchProblemToCategories(problem: string): TradeCategory[] {
  const normalized = normalizeText(problem);
  const words = normalized.split(" ").filter(w => w.length > 2);
  const scores = new Map<string, number>();

  for (const cat of TRADE_CATEGORIES) {
    let score = 0;
    const allKeywords = [
      cat.name, ...cat.keywords, ...cat.synonyms, ...cat.commonProblems,
      ...cat.specialties.flatMap(s => [s.name, ...s.keywords, ...s.synonyms, ...s.commonProblems])
    ].map(normalizeText);

    for (const word of words) {
      for (const keyword of allKeywords) {
        if (keyword.includes(word)) score += 1;
        if (word.includes(keyword)) score += 2;
        if (keyword === word) score += 5;
      }
    }

    if (score > 0) scores.set(cat.id, score);
  }

  return TRADE_CATEGORIES
    .filter(cat => (scores.get(cat.id) ?? 0) > 0)
    .sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
}

// Catalogue des catégories actives pour l'UI
export function getActiveCategories(): TradeCategory[] {
  return TRADE_CATEGORIES
    .filter(cat => cat.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export function getCategoryById(id: string): TradeCategory | undefined {
  return TRADE_CATEGORIES.find(cat => cat.id === id);
}
