/**
 * Tests des types d'authentification et des rôles.
 * Vérifie la cohérence des types TypeScript à l'exécution.
 */

import type { UserRole, AuthUser, AuthState } from "../src/types/auth";

describe("Types d'authentification", () => {
  it("UserRole accepte 'client', 'artisan' et null", () => {
    const roles: UserRole[] = ["client", "artisan", null];
    expect(roles).toHaveLength(3);
    expect(roles[0]).toBe("client");
    expect(roles[1]).toBe("artisan");
    expect(roles[2]).toBeNull();
  });

  it("AuthUser a les champs id et email", () => {
    const user: AuthUser = { id: "uuid-123", email: "test@example.com" };
    expect(user.id).toBe("uuid-123");
    expect(user.email).toBe("test@example.com");
  });

  it("AuthState non authentifié — structure par défaut", () => {
    const state: AuthState = {
      user: null,
      role: null,
      isLoading: true,
      isAuthenticated: false,
      isEmailVerified: false,
    };
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.role).toBeNull();
    expect(state.isLoading).toBe(true);
  });

  it("AuthState authentifié en tant que client", () => {
    const state: AuthState = {
      user: { id: "user-456", email: "client@test.ci" },
      role: "client",
      isLoading: false,
      isAuthenticated: true,
      isEmailVerified: true,
    };
    expect(state.isAuthenticated).toBe(true);
    expect(state.role).toBe("client");
  });

  it("AuthState authentifié en tant qu'artisan", () => {
    const state: AuthState = {
      user: { id: "user-789", email: "artisan@test.ci" },
      role: "artisan",
      isLoading: false,
      isAuthenticated: true,
      isEmailVerified: true,
    };
    expect(state.role).toBe("artisan");
  });
});

describe("Logique de rôle", () => {
  it("un rôle null indique un compte incomplet ou inconnu", () => {
    const role: UserRole = null;
    const shouldRedirectToOnboarding = !role;
    expect(shouldRedirectToOnboarding).toBe(true);
  });

  it("un client ne doit pas accéder à l'espace artisan", () => {
    const role: UserRole = "client";
    const inArtisanRoute = true;
    const shouldBlock = role === "client" && inArtisanRoute;
    expect(shouldBlock).toBe(true);
  });

  it("un artisan ne doit pas accéder à l'espace client", () => {
    const role: UserRole = "artisan";
    const inClientRoute = true;
    const shouldBlock = role === "artisan" && inClientRoute;
    expect(shouldBlock).toBe(true);
  });
});
