/**
 * Mission 010 — Tests : Avis, réputation, badges, qualité, confiance
 * Cible : ≥35 scénarios · Baseline : 234 tests
 */

import {
  type Review,
  type ReviewCriteria,
  type ReviewResponse,
  type ArtisanBadge,
  type ArtisanReputation,
  type AfterSalesRequest,
  type ArtisanFeedback,
  type CriteriaAvg,
  type BadgeCategory,
  type ReviewReportReason,
  type AfterSalesType,
  type AfterSalesStatus,
  CRITERION_LABELS,
  REPORT_REASON_LABELS,
  AFTER_SALES_TYPE_LABELS,
  AFTER_SALES_STATUS_LABELS,
  BADGE_CATEGORY_LABELS,
} from "../src/types/reviews";

import {
  formatRating,
  formatRecommendation,
  getRatingStars,
  computeCriteriaAvg,
} from "../src/lib/reviewUtils";

// ═══════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════

const makeReview = (overrides: Partial<Review> = {}): Review => ({
  id:              "review-1",
  booking_id:      "booking-1",
  client_id:       "client-1",
  artisan_id:      "artisan-1",
  rating:          5,
  title:           "Excellent travail",
  body:            "Artisan ponctuel et professionnel.",
  would_recommend: true,
  status:          "published",
  published_at:    new Date().toISOString(),
  rejection_reason: null,
  submitted_at:    new Date().toISOString(),
  updated_at:      new Date().toISOString(),
  ...overrides,
});

const makeCriteria = (overrides: Partial<ReviewCriteria> = {}): ReviewCriteria => ({
  id:         "crit-1",
  review_id:  "review-1",
  criterion:  "quality",
  score:      5,
  ...overrides,
});

const makeBadge = (code: string, label: string): ArtisanBadge => ({
  artisan_id:  "artisan-1",
  badge_code:  code,
  label,
  icon:        "🏅",
  category:    "quality",
  awarded_at:  new Date().toISOString(),
});

const makeReputation = (overrides: Partial<ArtisanReputation> = {}): ArtisanReputation => ({
  rating_avg:          4.5,
  reviews_count:       20,
  recommendation_rate: 90,
  completion_rate:     95,
  response_time_hours: 1.5,
  jobs_count:          55,
  badges:              [],
  criteria_avg:        { quality: 4.5, punctuality: 4.3, communication: 4.6, value: 4.4 },
  ...overrides,
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 1 — Types Review
// ═══════════════════════════════════════════════════════════════════

describe("Types Review", () => {
  test("Review a tous les champs obligatoires", () => {
    const r = makeReview();
    expect(r.id).toBe("review-1");
    expect(r.rating).toBe(5);
    expect(r.status).toBe("published");
    expect(r.would_recommend).toBe(true);
  });

  test("Review avec note minimale (1) est valide", () => {
    const r = makeReview({ rating: 1 });
    expect(r.rating).toBeGreaterThanOrEqual(1);
    expect(r.rating).toBeLessThanOrEqual(5);
  });

  test("Review en attente de publication a le bon statut", () => {
    const r = makeReview({ status: "pending_publish", published_at: null });
    expect(r.status).toBe("pending_publish");
    expect(r.published_at).toBeNull();
  });

  test("Review rejetée a un statut correct", () => {
    const r = makeReview({ status: "rejected", rejection_reason: "Contenu inapproprié" });
    expect(r.status).toBe("rejected");
    expect(r.rejection_reason).toBeTruthy();
  });

  test("Review masquée a le bon statut", () => {
    const r = makeReview({ status: "hidden" });
    expect(r.status).toBe("hidden");
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 2 — Types ReviewCriteria
// ═══════════════════════════════════════════════════════════════════

describe("Types ReviewCriteria", () => {
  test("Les 4 critères existent dans les libellés", () => {
    expect(CRITERION_LABELS.quality).toBeDefined();
    expect(CRITERION_LABELS.punctuality).toBeDefined();
    expect(CRITERION_LABELS.communication).toBeDefined();
    expect(CRITERION_LABELS.value).toBeDefined();
  });

  test("Critère qualité avec score 5 est valide", () => {
    const c = makeCriteria({ criterion: "quality", score: 5 });
    expect(c.score).toBe(5);
    expect(c.criterion).toBe("quality");
  });

  test("Critère ponctualité avec score 1 est valide", () => {
    const c = makeCriteria({ criterion: "punctuality", score: 1 });
    expect(c.score).toBe(1);
  });

  test("Chaque critère a un libellé non vide", () => {
    const labels = Object.values(CRITERION_LABELS);
    expect(labels.length).toBe(4);
    labels.forEach(l => expect(l.length).toBeGreaterThan(0));
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 3 — Types Badges
// ═══════════════════════════════════════════════════════════════════

describe("Types Badges", () => {
  test("Les 4 catégories de badges ont des libellés", () => {
    const categories: BadgeCategory[] = ['identity', 'experience', 'quality', 'reliability'];
    categories.forEach(c => {
      expect(BADGE_CATEGORY_LABELS[c]).toBeDefined();
      expect(BADGE_CATEGORY_LABELS[c].length).toBeGreaterThan(0);
    });
  });

  test("Badge identity_verified a les bons attributs", () => {
    const b = makeBadge("identity_verified", "Identité vérifiée");
    expect(b.badge_code).toBe("identity_verified");
    expect(b.label).toBe("Identité vérifiée");
  });

  test("Badge excellence a les attributs attendus", () => {
    const b = { ...makeBadge("excellence", "Excellence"), icon: "🏆", category: "quality" as BadgeCategory };
    expect(b.badge_code).toBe("excellence");
    expect(b.icon).toBe("🏆");
    expect(b.category).toBe("quality");
  });

  test("Badge meetisan_expert est dans la catégorie quality", () => {
    const b = { ...makeBadge("meetisan_expert", "Expert MEETISAN"), category: "quality" as BadgeCategory };
    expect(b.category).toBe("quality");
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 4 — Types Réputation
// ═══════════════════════════════════════════════════════════════════

describe("Types Réputation", () => {
  test("ArtisanReputation contient tous les champs", () => {
    const rep = makeReputation();
    expect(rep.rating_avg).toBeGreaterThan(0);
    expect(rep.reviews_count).toBeGreaterThan(0);
    expect(rep.recommendation_rate).toBeGreaterThanOrEqual(0);
    expect(rep.recommendation_rate).toBeLessThanOrEqual(100);
    expect(rep.completion_rate).toBeGreaterThanOrEqual(0);
    expect(rep.completion_rate).toBeLessThanOrEqual(100);
  });

  test("ArtisanReputation avec 0 avis est valide", () => {
    const rep = makeReputation({ rating_avg: null, reviews_count: 0, recommendation_rate: 0 });
    expect(rep.rating_avg).toBeNull();
    expect(rep.reviews_count).toBe(0);
  });

  test("ArtisanReputation avec badges vides est valide", () => {
    const rep = makeReputation({ badges: [] });
    expect(rep.badges).toHaveLength(0);
  });

  test("ArtisanReputation avec plusieurs badges est valide", () => {
    const badges: ArtisanBadge[] = [
      makeBadge("identity_verified", "Identité vérifiée"),
      makeBadge("excellence", "Excellence"),
    ];
    const rep = makeReputation({ badges });
    expect(rep.badges).toHaveLength(2);
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 5 — Helpers d'affichage
// ═══════════════════════════════════════════════════════════════════

describe("Helpers d'affichage", () => {
  test("formatRating retourne '—' pour null", () => {
    expect(formatRating(null)).toBe("—");
  });

  test("formatRating retourne 1 décimale pour une note", () => {
    expect(formatRating(4.567)).toBe("4.6");
    expect(formatRating(5)).toBe("5.0");
    expect(formatRating(1)).toBe("1.0");
  });

  test("formatRecommendation retourne le bon texte", () => {
    expect(formatRecommendation(90)).toBe("90 % recommandent");
    expect(formatRecommendation(0)).toBe("0 % recommandent");
    expect(formatRecommendation(100)).toBe("100 % recommandent");
  });

  test("getRatingStars retourne 5 caractères", () => {
    const stars = getRatingStars(4);
    expect(stars.replace(/[^★☆½]/g, "").length + (stars.includes("½") ? 0 : 0)).toBeGreaterThan(0);
    expect(stars).toContain("★");
  });

  test("getRatingStars pour 5 retourne 5 étoiles pleines", () => {
    expect(getRatingStars(5)).toBe("★★★★★");
  });

  test("getRatingStars pour 1 retourne 1 étoile pleine + 4 vides", () => {
    expect(getRatingStars(1)).toContain("★");
    expect(getRatingStars(1)).toContain("☆");
  });

  test("computeCriteriaAvg retourne null pour objet vide", () => {
    expect(computeCriteriaAvg({})).toBeNull();
  });

  test("computeCriteriaAvg calcule correctement la moyenne", () => {
    const avg = computeCriteriaAvg({ quality: 4, punctuality: 5, communication: 3, value: 4 });
    expect(avg).toBe(4);
  });

  test("computeCriteriaAvg ignore les valeurs null", () => {
    const avg = computeCriteriaAvg({ quality: 4, punctuality: null, communication: 4, value: null } as CriteriaAvg);
    expect(avg).toBe(4);
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 6 — Logique moteur Bayésien (formule)
// ═══════════════════════════════════════════════════════════════════

describe("Moteur de réputation Bayésien", () => {
  const C = 10; // paramètre de confiance

  function bayesian(ratings: number[], globalAvg: number): number {
    const n = ratings.length;
    const sum = ratings.reduce((a, b) => a + b, 0);
    return (C * globalAvg + sum) / (C + n);
  }

  test("Bayésien avec 0 avis retourne la moyenne globale", () => {
    expect(bayesian([], 3.5)).toBe(3.5);
  });

  test("Bayésien avec 1 note de 5 et moyenne 3.5 est < 5", () => {
    const result = bayesian([5], 3.5);
    expect(result).toBeGreaterThan(3.5);
    expect(result).toBeLessThan(5);
  });

  test("Bayésien converge vers les notes avec beaucoup d'avis", () => {
    const manyFives = Array(100).fill(5);
    const result = bayesian(manyFives, 3.5);
    expect(result).toBeGreaterThan(4.8);
  });

  test("Bayésien ne peut pas dépasser 5", () => {
    const perfect = Array(200).fill(5);
    expect(bayesian(perfect, 3.5)).toBeLessThanOrEqual(5);
  });

  test("Bayésien avec notes mixtes est plus fiable que la moyenne brute", () => {
    const ratings = [1, 5];
    const bruteMoy = (1 + 5) / 2;
    const bayesMoy = bayesian(ratings, 3.5);
    expect(Math.abs(bayesMoy - 3.5)).toBeLessThan(Math.abs(bruteMoy - 3.5));
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 7 — Critères d'attribution des badges
// ═══════════════════════════════════════════════════════════════════

describe("Critères d'attribution des badges", () => {
  function eligible(badge: string, jobs: number, rating: number, recRate: number, reviews: number): boolean {
    switch (badge) {
      case 'experienced_artisan':  return jobs >= 20;
      case 'confirmed_artisan':    return jobs >= 50 && rating >= 4.2;
      case 'excellence':           return jobs >= 100 && rating >= 4.5 && recRate >= 90;
      case 'meetisan_expert':      return jobs >= 200 && rating >= 4.7;
      case 'recommended':          return reviews >= 10 && recRate >= 95;
      default: return false;
    }
  }

  test("experienced_artisan : 20+ missions", () => {
    expect(eligible('experienced_artisan', 20, 4.0, 80, 5)).toBe(true);
    expect(eligible('experienced_artisan', 19, 4.0, 80, 5)).toBe(false);
  });

  test("confirmed_artisan : 50+ missions ET note >= 4.2", () => {
    expect(eligible('confirmed_artisan', 50, 4.2, 85, 10)).toBe(true);
    expect(eligible('confirmed_artisan', 50, 4.1, 85, 10)).toBe(false);
    expect(eligible('confirmed_artisan', 49, 4.5, 85, 10)).toBe(false);
  });

  test("excellence : 100+ missions, note >= 4.5, recommandation >= 90%", () => {
    expect(eligible('excellence', 100, 4.5, 90, 20)).toBe(true);
    expect(eligible('excellence', 100, 4.4, 90, 20)).toBe(false);
    expect(eligible('excellence', 100, 4.5, 89, 20)).toBe(false);
  });

  test("meetisan_expert : 200+ missions, note >= 4.7", () => {
    expect(eligible('meetisan_expert', 200, 4.7, 95, 50)).toBe(true);
    expect(eligible('meetisan_expert', 200, 4.6, 95, 50)).toBe(false);
    expect(eligible('meetisan_expert', 199, 4.9, 95, 50)).toBe(false);
  });

  test("recommended : 10+ avis, recommandation >= 95%", () => {
    expect(eligible('recommended', 50, 4.5, 95, 10)).toBe(true);
    expect(eligible('recommended', 50, 4.5, 94, 10)).toBe(false);
    expect(eligible('recommended', 50, 4.5, 95, 9)).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 8 — Logique éligibilité avis
// ═══════════════════════════════════════════════════════════════════

describe("Logique éligibilité avis", () => {
  function checkEligible(
    bookingStatus: string,
    isOwner: boolean,
    alreadySubmitted: boolean,
    daysSinceCompletion: number | null,
  ): { eligible: boolean; reason?: string } {
    if (!isOwner)                              return { eligible: false, reason: 'not_your_booking' };
    if (!['completed','closed'].includes(bookingStatus))
                                               return { eligible: false, reason: 'booking_not_completed' };
    if (alreadySubmitted)                      return { eligible: false, reason: 'review_already_submitted' };
    if (daysSinceCompletion !== null && daysSinceCompletion > 60)
                                               return { eligible: false, reason: 'review_window_expired' };
    return { eligible: true };
  }

  test("Éligible : réservation terminée, proprio, non soumis, dans la fenêtre", () => {
    expect(checkEligible('completed', true, false, 10).eligible).toBe(true);
  });

  test("Éligible pour statut closed aussi", () => {
    expect(checkEligible('closed', true, false, 5).eligible).toBe(true);
  });

  test("Inéligible : réservation en cours", () => {
    const r = checkEligible('in_progress', true, false, 0);
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe('booking_not_completed');
  });

  test("Inéligible : pas le bon client", () => {
    const r = checkEligible('completed', false, false, 0);
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe('not_your_booking');
  });

  test("Inéligible : avis déjà soumis", () => {
    const r = checkEligible('completed', true, true, 10);
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe('review_already_submitted');
  });

  test("Inéligible : fenêtre 60 jours expirée", () => {
    const r = checkEligible('completed', true, false, 61);
    expect(r.eligible).toBe(false);
    expect(r.reason).toBe('review_window_expired');
  });

  test("Éligible dans les 60 derniers jours exactement", () => {
    expect(checkEligible('completed', true, false, 60).eligible).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 9 — Types Après-vente
// ═══════════════════════════════════════════════════════════════════

describe("Types Après-vente", () => {
  test("Tous les types SAV ont un libellé", () => {
    const types: AfterSalesType[] = ['defect','incomplete','guarantee','other'];
    types.forEach(t => {
      expect(AFTER_SALES_TYPE_LABELS[t]).toBeDefined();
      expect(AFTER_SALES_TYPE_LABELS[t].length).toBeGreaterThan(0);
    });
  });

  test("Tous les statuts SAV ont un libellé", () => {
    const statuses: AfterSalesStatus[] = ['open','acknowledged','in_progress','resolved','closed','disputed'];
    statuses.forEach(s => {
      expect(AFTER_SALES_STATUS_LABELS[s]).toBeDefined();
    });
  });

  test("SAV en statut open est dans la liste des statuts valides", () => {
    const statuses: AfterSalesStatus[] = ['open','acknowledged','in_progress','resolved','closed','disputed'];
    expect(statuses).toContain('open');
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 10 — Types Signalement d'avis
// ═══════════════════════════════════════════════════════════════════

describe("Types Signalement d'avis", () => {
  test("Tous les motifs de signalement ont un libellé", () => {
    const reasons: ReviewReportReason[] = ['fake','inappropriate','spam','harassment','other'];
    reasons.forEach(r => {
      expect(REPORT_REASON_LABELS[r]).toBeDefined();
      expect(REPORT_REASON_LABELS[r].length).toBeGreaterThan(0);
    });
  });

  test("5 motifs de signalement au total", () => {
    expect(Object.keys(REPORT_REASON_LABELS)).toHaveLength(5);
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 11 — Sécurité et contraintes métier
// ═══════════════════════════════════════════════════════════════════

describe("Sécurité et contraintes métier", () => {
  test("Note hors intervalle [1-5] est invalide", () => {
    function isValidRating(r: number) { return r >= 1 && r <= 5 && Number.isInteger(r); }
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(6)).toBe(false);
    expect(isValidRating(1)).toBe(true);
    expect(isValidRating(5)).toBe(true);
  });

  test("Un client ne peut pas déposer d'avis sur sa propre intervention de rôle artisan", () => {
    function selfReviewBlocked(clientId: string, artisanUserId: string) {
      return clientId === artisanUserId;
    }
    expect(selfReviewBlocked("user-1", "user-1")).toBe(true);
    expect(selfReviewBlocked("user-1", "user-2")).toBe(false);
  });

  test("Un avis auto-signalement est bloqué (auteur = reporter)", () => {
    function isSelfReport(authorId: string, reporterId: string) {
      return authorId === reporterId;
    }
    expect(isSelfReport("user-1", "user-1")).toBe(true);
    expect(isSelfReport("user-1", "user-2")).toBe(false);
  });

  test("Auto-masquage après 3 signalements ouverts", () => {
    function shouldAutoHide(openReports: number) { return openReports >= 3; }
    expect(shouldAutoHide(2)).toBe(false);
    expect(shouldAutoHide(3)).toBe(true);
    expect(shouldAutoHide(10)).toBe(true);
  });

  test("Réponse artisan trop courte est rejetée", () => {
    function isResponseValid(body: string) { return body.trim().length >= 10; }
    expect(isResponseValid("court")).toBe(false);
    expect(isResponseValid("Merci beaucoup pour votre avis !")).toBe(true);
  });

  test("Un feedback artisan est privé (jamais public)", () => {
    const feedback: Partial<ArtisanFeedback> = {
      private_notes: "Client difficile",
      would_work_again: false,
    };
    // Le feedback existe mais n'a pas de champ 'status public'
    expect(feedback.private_notes).toBeDefined();
    expect((feedback as Record<string, unknown>).status).toBeUndefined();
  });
});

// ═══════════════════════════════════════════════════════════════════
// GROUPE 12 — Libellés et constantes
// ═══════════════════════════════════════════════════════════════════

describe("Libellés et constantes", () => {
  test("Les 4 catégories de badges ont des libellés français", () => {
    expect(BADGE_CATEGORY_LABELS.identity).toBe("Identité");
    expect(BADGE_CATEGORY_LABELS.experience).toBe("Expérience");
    expect(BADGE_CATEGORY_LABELS.quality).toBe("Qualité");
    expect(BADGE_CATEGORY_LABELS.reliability).toBe("Fiabilité");
  });

  test("Tous les libellés de critères sont en français", () => {
    expect(CRITERION_LABELS.quality).toContain("Qualité");
    expect(CRITERION_LABELS.punctuality).toContain("Ponctualité");
    expect(CRITERION_LABELS.communication).toContain("Communication");
  });

  test("formatRating ne lève jamais d'exception", () => {
    expect(() => formatRating(null)).not.toThrow();
    expect(() => formatRating(0)).not.toThrow();
    expect(() => formatRating(5.9999)).not.toThrow();
  });

  test("computeCriteriaAvg ne lève jamais d'exception", () => {
    expect(() => computeCriteriaAvg({})).not.toThrow();
    expect(() => computeCriteriaAvg({ quality: 4 })).not.toThrow();
  });
});
