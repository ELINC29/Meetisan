-- ============================================================
-- MEETISAN — LOT 24 : Correctif récursion infinie admin_roles RLS
-- Mission 015-B — Corrige "infinite recursion detected in policy for relation admin_roles"
-- ============================================================
-- Problème : Les policies RLS sur admin_roles, artisans et profiles
-- se consultent mutuellement en boucle :
--   profiles_select_by_admins → EXISTS(admin_roles)
--   → déclenche admin_roles_read_all_for_active_admins
--   → EXISTS(admin_roles) → récursion infinie
--
-- Correctif : Fonction SECURITY DEFINER is_active_admin() qui contourne RLS
-- lors de la vérification du statut admin.
--
-- ⚠️ À appliquer manuellement dans le SQL Editor du Supabase Dashboard.
-- ⚠️ NE PAS appliquer en production sans autorisation explicite.
-- ============================================================

-- ── 1. Fonction SECURITY DEFINER ────────────────────────────
-- Contourne RLS pour vérifier si l'utilisateur courant est admin actif.
CREATE OR REPLACE FUNCTION public.is_active_admin(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE user_id = p_user_id AND is_active = TRUE
  );
$$;

-- ── 2. Policies admin_roles ──────────────────────────────────
DROP POLICY IF EXISTS "admin_roles_read_all_for_active_admins" ON public.admin_roles;
CREATE POLICY "admin_roles_read_all_for_active_admins"
  ON public.admin_roles FOR SELECT
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "admin_roles_manage_by_super_admin" ON public.admin_roles;
CREATE POLICY "admin_roles_manage_by_super_admin"
  ON public.admin_roles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid()
        AND ar.is_active = TRUE
        AND ar.role = 'super_admin'
    )
  );

-- ── 3. Policies artisans ─────────────────────────────────────
DROP POLICY IF EXISTS "artisans_select_by_admins" ON public.artisans;
CREATE POLICY "artisans_select_by_admins"
  ON public.artisans FOR SELECT
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "artisans_update_by_admins" ON public.artisans;
CREATE POLICY "artisans_update_by_admins"
  ON public.artisans FOR UPDATE
  USING (public.is_active_admin());

-- ── 4. Policies profiles ─────────────────────────────────────
DROP POLICY IF EXISTS "profiles_select_by_admins" ON public.profiles;
CREATE POLICY "profiles_select_by_admins"
  ON public.profiles FOR SELECT
  USING (public.is_active_admin());

DROP POLICY IF EXISTS "profiles_update_by_admins" ON public.profiles;
CREATE POLICY "profiles_update_by_admins"
  ON public.profiles FOR UPDATE
  USING (public.is_active_admin());
