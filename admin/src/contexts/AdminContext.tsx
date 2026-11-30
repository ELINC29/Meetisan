import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import type { AdminUser, AdminRole, Permission, AdminNotification } from "@/types/admin";

interface AdminContextValue {
  adminUser: AdminUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  notifications: AdminNotification[];
  unreadCount: number;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);

  const resolveAdmin = async (userId: string, email: string) => {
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

    const user: AdminUser = {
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
    };
    setAdminUser(user);

    // Log last login
    await supabase
      .from("admin_roles")
      .update({ last_login_at: new Date().toISOString() })
      .eq("user_id", userId);
  };

  const refreshNotifications = async () => {
    if (!adminUser) return;
    const { data } = await supabase
      .from("admin_notifications")
      .select("*")
      .or(`target_user_id.eq.${adminUser.user_id},target_user_id.is.null`)
      .order("created_at", { ascending: false })
      .limit(50);
    setNotifications((data ?? []) as AdminNotification[]);
  };

  const markNotificationRead = async (id: string) => {
    await supabase.from("admin_notifications").update({ is_read: true }).eq("id", id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        await resolveAdmin(session.user.id, session.user.email ?? "");
      }
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        await resolveAdmin(session.user.id, session.user.email ?? "");
      } else if (event === "SIGNED_OUT") {
        setAdminUser(null);
        setNotifications([]);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!adminUser) return;
    refreshNotifications();

    // Realtime notifications
    const channel = supabase
      .channel("admin_notifications")
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "admin_notifications",
        filter: `target_user_id=eq.${adminUser.user_id}`,
      }, (payload) => {
        setNotifications((prev) => [payload.new as AdminNotification, ...prev]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [adminUser]); // eslint-disable-line react-hooks/exhaustive-deps

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setAdminUser(null);
    setNotifications([]);
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <AdminContext.Provider value={{
      adminUser, isLoading, isAuthenticated: adminUser !== null,
      notifications, unreadCount,
      signIn, signOut, refreshNotifications, markNotificationRead,
    }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdminContext(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdminContext doit être utilisé dans AdminProvider");
  return ctx;
}
