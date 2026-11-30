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

async function buildAuthUser(supabaseUser: { id: string; email?: string; email_confirmed_at?: string | null }, role: UserRole): Promise<AuthUser> {
  const base: AuthUser = {
    id: supabaseUser.id,
    email: supabaseUser.email ?? "",
    email_confirmed_at: supabaseUser.email_confirmed_at ?? null,
  };

  if (role === "artisan") {
    const { data } = await supabase
      .from("artisans")
      .select("full_name, phone, avatar_url")
      .eq("user_id", supabaseUser.id)
      .maybeSingle();
    return { ...base, full_name: data?.full_name ?? undefined, phone: data?.phone ?? undefined, avatar_url: data?.avatar_url ?? undefined };
  }

  if (role === "client") {
    const { data } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", supabaseUser.id)
      .maybeSingle();
    return { ...base, full_name: (data as { full_name?: string } | null)?.full_name ?? undefined };
  }

  return base;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [role, setRole] = useState<UserRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Restauration de session au démarrage
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const resolvedRole = await resolveRole(session.user.id);
        const authUser = await buildAuthUser(session.user, resolvedRole);
        setUser(authUser);
        setRole(resolvedRole);
      }
      setIsLoading(false);
    });

    // Écoute des changements d'état d'authentification
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        // Résoudre le rôle lors de la connexion ou du rafraîchissement
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          const resolvedRole = await resolveRole(session.user.id);
          const authUser = await buildAuthUser(session.user, resolvedRole);
          setUser(authUser);
          setRole(resolvedRole);
        } else {
          setUser((prev) => prev ?? { id: session.user!.id, email: session.user!.email ?? "" });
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
    const refreshed = await buildAuthUser({ id: user.id, email: user.email, email_confirmed_at: user.email_confirmed_at }, resolvedRole);
    setUser(refreshed);
    setRole(resolvedRole);
  };

  const updateProfile = async (
    updates: Partial<Pick<AuthUser, "full_name" | "phone" | "avatar_url">>
  ): Promise<{ error: string | null }> => {
    if (!user || !role) return { error: "Non connecté" };

    const table = role === "artisan" ? "artisans" : "profiles";
    const idField = role === "artisan" ? "user_id" : "id";

    const { error } = await supabase
      .from(table)
      .update(updates)
      .eq(idField, user.id);

    if (!error) {
      setUser((prev) => prev ? { ...prev, ...updates } : prev);
    }

    return { error: error?.message ?? null };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isLoading,
        isAuthenticated: !!user,
        isEmailVerified: !!(user?.email_confirmed_at),
        signIn,
        signOut,
        refreshRole,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
