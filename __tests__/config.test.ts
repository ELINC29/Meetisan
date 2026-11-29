/**
 * Tests de validation de la configuration environnement.
 * Vérifie que les variables EXPO_PUBLIC nécessaires sont présentes.
 */

describe("Configuration de l'environnement", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("lève une erreur si EXPO_PUBLIC_SUPABASE_URL est absent", () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-key";

    expect(() => {
      require("../src/lib/supabase");
    }).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });

  it("lève une erreur si EXPO_PUBLIC_SUPABASE_ANON_KEY est absent", () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

    expect(() => {
      require("../src/lib/supabase");
    }).toThrow(/EXPO_PUBLIC_SUPABASE_ANON_KEY/);
  });

  it("crée le client Supabase si les deux variables sont présentes", () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key";

    expect(() => {
      require("../src/lib/supabase");
    }).not.toThrow();
  });
});
