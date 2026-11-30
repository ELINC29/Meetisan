import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { AdminUser, AdminRole, Permission } from "@/types/admin";

interface AdminAuthState {
  adminUser: AdminUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export function useAdminAuth(): AdminAuthState & {
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
} {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const resolveAdminUser = useCallback(async (userId: string, email: string) => {
    const { data, error } = await supabase
      .from("admin_roles")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .single();

    if (error || !data) {
      setAdminUser(null);
      return;
    }

    setAdminUser({
      id: data.id,
      user_id: userId,
      email,
      full_name: data.full_name ?? null,
      role: data.role as AdminRole,
      permissions: (data.permissions ?? []) as Permission[],
      is_active: data.is_active,
      created_at: data.created_at,
      created_by: data.created_by ?? null,
      last_login_at: data.last_login_at ?? null,
    });
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        await resolveAdminUser(session.user.id, session.user.email ?? "");
      }
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        await resolveAdminUser(session.user.id, session.user.email ?? "");
      } else if (event === "SIGNED_OUT") {
        setAdminUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [resolveAdminUser]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setAdminUser(null);
  };

  return {
    adminUser,
    isLoading,
    isAuthenticated: adminUser !== null,
    signIn,
    signOut,
  };
}
