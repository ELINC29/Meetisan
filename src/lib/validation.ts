// Utilitaires de validation et normalisation pour les formulaires Meetisan

// === TÉLÉPHONE IVOIRIEN ===

// Préfixes valides Côte d'Ivoire (MTN, Orange, Moov, Wave)
// Source : ARTCI — liste officielle des préfixes autorisés
const CI_PREFIXES = ["01", "05", "07", "27", "25", "08", "21"];

export function normalizeIvorianPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-().+]/g, "");

  // Déjà en format international +225
  if (digits.startsWith("225") && digits.length === 13) {
    const local = digits.slice(3);
    if (CI_PREFIXES.some((p) => local.startsWith(p))) {
      return `+225 ${local.slice(0, 2)} ${local.slice(2, 4)} ${local.slice(4, 6)} ${local.slice(6, 8)} ${local.slice(8, 10)}`;
    }
  }

  // Format local 10 chiffres avec zéro initial (0712345678)
  if (digits.length === 10 && digits.startsWith("0")) {
    const prefix = digits.slice(0, 2);
    if (CI_PREFIXES.some((p) => p === prefix)) {
      return `+225 ${digits.slice(0, 2)} ${digits.slice(2, 4)} ${digits.slice(4, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)}`;
    }
  }

  // Format local 10 chiffres sans zéro initial (2512345678 / 2712345678)
  if (digits.length === 10 && !digits.startsWith("0")) {
    const prefix = digits.slice(0, 2);
    if (CI_PREFIXES.some((p) => p === prefix)) {
      return `+225 ${digits.slice(0, 2)} ${digits.slice(2, 4)} ${digits.slice(4, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)}`;
    }
  }

  // Format sans zéro initial (712345678 — 9 chiffres, préfixe 2 chiffres avec 0)
  if (digits.length === 9) {
    const prefix = `0${digits.slice(0, 1)}`;
    if (CI_PREFIXES.some((p) => p === prefix)) {
      return `+225 0${digits.slice(0, 1)} ${digits.slice(1, 3)} ${digits.slice(3, 5)} ${digits.slice(5, 7)} ${digits.slice(7, 9)}`;
    }
  }

  return null;
}

export function isIvorianPhone(raw: string): boolean {
  return normalizeIvorianPhone(raw) !== null;
}

export function formatPhoneDisplay(raw: string): string {
  const normalized = normalizeIvorianPhone(raw);
  return normalized ?? raw;
}

// === EMAIL ===

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

// === MOT DE PASSE ===

export type PasswordStrength = "weak" | "medium" | "strong" | "very_strong";

export interface PasswordAnalysis {
  strength: PasswordStrength;
  score: number; // 0-4
  feedback: string[];
}

export function analyzePassword(password: string): PasswordAnalysis {
  const feedback: string[] = [];
  let score = 0;

  if (password.length >= 8) score++;
  else feedback.push("Au moins 8 caractères");

  if (password.length >= 12) score++;

  if (/[A-Z]/.test(password)) score++;
  else feedback.push("Au moins une majuscule");

  if (/[0-9]/.test(password)) score++;
  else feedback.push("Au moins un chiffre");

  if (/[^A-Za-z0-9]/.test(password)) score++;
  else feedback.push("Au moins un caractère spécial");

  const strength: PasswordStrength =
    score <= 1 ? "weak" : score === 2 ? "medium" : score === 3 ? "strong" : "very_strong";

  return { strength, score: Math.min(score, 4), feedback };
}

export function isStrongEnough(password: string): boolean {
  return analyzePassword(password).score >= 2;
}

// === OTP ===

export function isValidOTP(code: string): boolean {
  return /^\d{6}$/.test(code);
}

// === FORMULAIRE D'INSCRIPTION ===

export interface RegistrationErrors {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirm?: string;
}

export function validateRegistrationForm(values: {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirm: string;
}): RegistrationErrors {
  const errors: RegistrationErrors = {};

  if (!values.name.trim() || values.name.trim().length < 2) {
    errors.name = "Nom invalide (minimum 2 caractères)";
  }

  if (!isValidEmail(values.email)) {
    errors.email = "Adresse email invalide";
  }

  if (!isIvorianPhone(values.phone)) {
    errors.phone = "Numéro ivoirien invalide (ex: 07 12 34 56 78)";
  }

  const { score } = analyzePassword(values.password);
  if (values.password.length < 6) {
    errors.password = "Minimum 6 caractères";
  } else if (score < 2) {
    errors.password = "Mot de passe trop simple";
  }

  if (values.confirm !== values.password) {
    errors.confirm = "Les mots de passe ne correspondent pas";
  }

  return errors;
}
