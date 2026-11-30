-- Migration 007 — Favoris artisans
-- Mission 007 — LOT 11
-- IMPORTANT : Ne jamais appliquer sans autorisation explicite sur la production.

CREATE TABLE IF NOT EXISTS public.artisan_favorites (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  artisan_id  UUID NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(client_id, artisan_id)
);

CREATE INDEX IF NOT EXISTS artisan_favorites_client_id_idx  ON public.artisan_favorites(client_id);
CREATE INDEX IF NOT EXISTS artisan_favorites_artisan_id_idx ON public.artisan_favorites(artisan_id);

ALTER TABLE public.artisan_favorites ENABLE ROW LEVEL SECURITY;

-- Un client ne voit que ses propres favoris
DROP POLICY IF EXISTS "favorites_select_own" ON public.artisan_favorites;
CREATE POLICY "favorites_select_own"
  ON public.artisan_favorites FOR SELECT
  USING (auth.uid() = client_id);

DROP POLICY IF EXISTS "favorites_insert_own" ON public.artisan_favorites;
CREATE POLICY "favorites_insert_own"
  ON public.artisan_favorites FOR INSERT
  WITH CHECK (auth.uid() = client_id);

DROP POLICY IF EXISTS "favorites_delete_own" ON public.artisan_favorites;
CREATE POLICY "favorites_delete_own"
  ON public.artisan_favorites FOR DELETE
  USING (auth.uid() = client_id);

-- Les admins peuvent lire les favoris (pour analytics)
DROP POLICY IF EXISTS "favorites_select_admins" ON public.artisan_favorites;
CREATE POLICY "favorites_select_admins"
  ON public.artisan_favorites FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );
