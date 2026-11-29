import React, { createContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { AuthContextValue, AuthUser, UserRole } from "../types/auth";

export const AuthContext = createContext<AuthContextValue | null>(null);

// Résout le rôle depuis la DB — source d'autorité : tables artisans / profiles
// Ne jamais se fier aux paramètres URL ni aux user_metadata pour les autorisations.
async function resolveRole(userId: string): Promise<UserRole> {
  const { data: artisan } = await supabase
    .from("artisans")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (artisan) return "artisan";

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (profile) return "client";

  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Restauration de session au démarrage
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const authUser: AuthUser = {
          id: session.user.id,
          email: session.user.email ?? "",
        };
        setUser(authUser);
        const resolvedRole = await resolveRole(session.user.id);
        setRole(resolvedRole);
      }
      setIsLoading(false);
    });

    // Écoute des changements d'état d'authentification
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        const authUser: AuthUser = {
          id: session.user.id,
          email: session.user.email ?? "",
        };
        setUser(authUser);

        // Résoudre le rôle lors de la connexion ou du rafraîchissement
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          const resolvedRole = await resolveRole(session.user.id);
          setRole(resolvedRole);
        }
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        setRole(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (
    email: string,
    password: string
  ): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error: error?.message ?? null };
  };

  const signOut = async (): Promise<void> => {
    await supabase.auth.signOut();
    setUser(null);
    setRole(null);
  };

  const refreshRole = async (): Promise<void> => {
    if (!user) return;
    const resolvedRole = await resolveRole(user.id);
    setRole(resolvedRole);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isLoading,
        isAuthenticated: !!user,
        signIn,
        signOut,
        refreshRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
