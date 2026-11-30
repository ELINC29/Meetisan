export type UserRole = "client" | "artisan" | "admin" | null;

export interface AuthUser {
  id: string;
  email: string;
  full_name?: string;
  phone?: string;
  avatar_url?: string;
  email_confirmed_at?: string | null;
}

export interface AuthState {
  user: AuthUser | null;
  role: UserRole;
  isLoading: boolean;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
}

export interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<AuthUser, "full_name" | "phone" | "avatar_url">>) => Promise<{ error: string | null }>;
}
