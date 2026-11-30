/**
 * Tests — Mission 005 : Authentification avancée et gestion des comptes
 * Suite couvre : validation téléphone ivoirien, email, mot de passe, OTP,
 * formulaire d'inscription, types TypeScript.
 */

import {
  normalizeIvorianPhone,
  isIvorianPhone,
  formatPhoneDisplay,
  isValidEmail,
  analyzePassword,
  isStrongEnough,
  isValidOTP,
  validateRegistrationForm,
} from "../src/lib/validation";
import type { AuthUser, UserRole, AuthContextValue } from "../src/types/auth";

// ════════════════════════════════════════════════════════════
// A. Normalisation téléphone ivoirien
// ════════════════════════════════════════════════════════════

describe("A. normalizeIvorianPhone", () => {
  test("A1 — préfixe 07 (MTN) format local", () => {
    expect(normalizeIvorianPhone("0712345678")).toBe("+225 07 12 34 56 78");
  });

  test("A2 — préfixe 05 (MTN) format local", () => {
    expect(normalizeIvorianPhone("0512345678")).toBe("+225 05 12 34 56 78");
  });

  test("A3 — préfixe 01 (Orange) format local", () => {
    expect(normalizeIvorianPhone("0112345678")).toBe("+225 01 12 34 56 78");
  });

  test("A4 — déjà au format +225 (13 chiffres)", () => {
    expect(normalizeIvorianPhone("+22507 12 34 56 78")).toBe("+225 07 12 34 56 78");
  });

  test("A5 — format avec espaces (07 12 34 56 78)", () => {
    expect(normalizeIvorianPhone("07 12 34 56 78")).toBe("+225 07 12 34 56 78");
  });

  test("A6 — préfixe 25 (Wave)", () => {
    expect(normalizeIvorianPhone("2512345678")).toBe("+225 25 12 34 56 78");
  });

  test("A7 — numéro invalide retourne null", () => {
    expect(normalizeIvorianPhone("123456")).toBeNull();
  });

  test("A8 — préfixe inconnu retourne null", () => {
    expect(normalizeIvorianPhone("0999999999")).toBeNull();
  });

  test("A9 — chaîne vide retourne null", () => {
    expect(normalizeIvorianPhone("")).toBeNull();
  });
});

// ════════════════════════════════════════════════════════════
// B. Validation téléphone (isIvorianPhone)
// ════════════════════════════════════════════════════════════

describe("B. isIvorianPhone", () => {
  test("B1 — 07 valide", () => {
    expect(isIvorianPhone("0712345678")).toBe(true);
  });

  test("B2 — préfixe invalide", () => {
    expect(isIvorianPhone("0999999999")).toBe(false);
  });

  test("B3 — trop court", () => {
    expect(isIvorianPhone("07123")).toBe(false);
  });

  test("B4 — formatPhoneDisplay retourne le format normalisé", () => {
    const result = formatPhoneDisplay("0712345678");
    expect(result).toBe("+225 07 12 34 56 78");
  });

  test("B5 — formatPhoneDisplay retourne l'entrée brute si invalide", () => {
    const invalid = "9999";
    expect(formatPhoneDisplay(invalid)).toBe(invalid);
  });
});

// ════════════════════════════════════════════════════════════
// C. Validation email
// ════════════════════════════════════════════════════════════

describe("C. isValidEmail", () => {
  test("C1 — email valide", () => {
    expect(isValidEmail("user@example.com")).toBe(true);
  });

  test("C2 — email gmail valide", () => {
    expect(isValidEmail("kouassi.bamba@gmail.com")).toBe(true);
  });

  test("C3 — sans arobase invalide", () => {
    expect(isValidEmail("invalide")).toBe(false);
  });

  test("C4 — sans domaine invalide", () => {
    expect(isValidEmail("user@")).toBe(false);
  });

  test("C5 — chaîne vide invalide", () => {
    expect(isValidEmail("")).toBe(false);
  });

  test("C6 — espaces en début/fin ignorés", () => {
    expect(isValidEmail("  user@example.com  ")).toBe(true);
  });
});

// ════════════════════════════════════════════════════════════
// D. Analyse de mot de passe
// ════════════════════════════════════════════════════════════

describe("D. analyzePassword", () => {
  test("D1 — mot de passe trop court est 'weak'", () => {
    const { strength } = analyzePassword("ab");
    expect(strength).toBe("weak");
  });

  test("D2 — 8 caractères sans majuscule ni chiffre est 'weak' ou 'medium'", () => {
    const { score } = analyzePassword("abcdefgh");
    expect(score).toBeGreaterThanOrEqual(1);
  });

  test("D3 — mot de passe fort (long + majuscule + chiffre)", () => {
    const { strength } = analyzePassword("MotDePasse123");
    expect(["strong", "very_strong"]).toContain(strength);
  });

  test("D4 — mot de passe très fort (tous critères)", () => {
    const { strength } = analyzePassword("MotDePasse123!");
    expect(strength).toBe("very_strong");
  });

  test("D5 — score 0 pour mot de passe vide", () => {
    const { score } = analyzePassword("");
    expect(score).toBe(0);
  });

  test("D6 — isStrongEnough: score >= 2", () => {
    expect(isStrongEnough("MotDePasse1")).toBe(true);
    expect(isStrongEnough("ab")).toBe(false);
  });

  test("D7 — feedback contient suggestions si faible", () => {
    const { feedback } = analyzePassword("abc");
    expect(feedback.length).toBeGreaterThan(0);
  });
});

// ════════════════════════════════════════════════════════════
// E. Validation OTP
// ════════════════════════════════════════════════════════════

describe("E. isValidOTP", () => {
  test("E1 — 6 chiffres valide", () => {
    expect(isValidOTP("123456")).toBe(true);
  });

  test("E2 — trop court invalide", () => {
    expect(isValidOTP("12345")).toBe(false);
  });

  test("E3 — trop long invalide", () => {
    expect(isValidOTP("1234567")).toBe(false);
  });

  test("E4 — caractères non-numériques invalide", () => {
    expect(isValidOTP("12345a")).toBe(false);
  });

  test("E5 — chaîne vide invalide", () => {
    expect(isValidOTP("")).toBe(false);
  });
});

// ════════════════════════════════════════════════════════════
// F. Validation formulaire d'inscription
// ════════════════════════════════════════════════════════════

describe("F. validateRegistrationForm", () => {
  const validForm = {
    name: "Kouassi Bamba",
    email: "kouassi@gmail.com",
    phone: "0712345678",
    password: "MotDePasse1",
    confirm: "MotDePasse1",
  };

  test("F1 — formulaire valide retourne un objet vide", () => {
    const errors = validateRegistrationForm(validForm);
    expect(Object.keys(errors)).toHaveLength(0);
  });

  test("F2 — nom manquant génère une erreur", () => {
    const errors = validateRegistrationForm({ ...validForm, name: "" });
    expect(errors.name).toBeDefined();
  });

  test("F3 — email invalide génère une erreur", () => {
    const errors = validateRegistrationForm({ ...validForm, email: "nonemail" });
    expect(errors.email).toBeDefined();
  });

  test("F4 — téléphone invalide génère une erreur", () => {
    const errors = validateRegistrationForm({ ...validForm, phone: "09999" });
    expect(errors.phone).toBeDefined();
  });

  test("F5 — mots de passe différents génèrent une erreur", () => {
    const errors = validateRegistrationForm({ ...validForm, confirm: "AutreMotDePasse1" });
    expect(errors.confirm).toBeDefined();
  });

  test("F6 — mot de passe trop court génère une erreur", () => {
    const errors = validateRegistrationForm({ ...validForm, password: "ab", confirm: "ab" });
    expect(errors.password).toBeDefined();
  });
});

// ════════════════════════════════════════════════════════════
// G. Types TypeScript (vérification de structure)
// ════════════════════════════════════════════════════════════

describe("G. Types AuthUser / UserRole", () => {
  test("G1 — AuthUser accepte id et email (champs requis)", () => {
    const user: AuthUser = { id: "uuid-1", email: "test@test.com" };
    expect(user.id).toBe("uuid-1");
    expect(user.email).toBe("test@test.com");
  });

  test("G2 — AuthUser accepte les champs optionnels", () => {
    const user: AuthUser = {
      id: "uuid-1",
      email: "test@test.com",
      full_name: "Kouassi",
      phone: "+225 07 00 00 00 00",
      avatar_url: "https://example.com/avatar.jpg",
      email_confirmed_at: "2026-11-30T00:00:00Z",
    };
    expect(user.full_name).toBe("Kouassi");
  });

  test("G3 — UserRole accepte 'client', 'artisan', 'admin', null", () => {
    const roles: UserRole[] = ["client", "artisan", "admin", null];
    expect(roles).toHaveLength(4);
  });

  test("G4 — AuthContextValue inclut updateProfile", () => {
    const ctx: Partial<AuthContextValue> = {
      updateProfile: async () => ({ error: null }),
    };
    expect(typeof ctx.updateProfile).toBe("function");
  });

  test("G5 — AuthContextValue inclut isEmailVerified", () => {
    const ctx: Partial<AuthContextValue> = { isEmailVerified: false };
    expect(ctx.isEmailVerified).toBe(false);
  });
});
