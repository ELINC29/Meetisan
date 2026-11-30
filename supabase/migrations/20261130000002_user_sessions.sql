-- ============================================================
-- MEETISAN — Migration : table user_sessions
-- Mission 005 — LOT 9
-- ============================================================
-- ⚠️  NE PAS APPLIQUER EN PRODUCTION SANS AUTORISATION EXPLICITE
-- ============================================================

CREATE TABLE IF NOT EXISTS public.user_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_token   TEXT NOT NULL UNIQUE,
  device_name     TEXT,
  platform        TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON public.user_sessions (user_id);

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- Un utilisateur ne voit et ne modifie que ses propres sessions
DROP POLICY IF EXISTS "sessions_select_own" ON public.user_sessions;
CREATE POLICY "sessions_select_own" ON public.user_sessions
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "sessions_insert_own" ON public.user_sessions;
CREATE POLICY "sessions_insert_own" ON public.user_sessions
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "sessions_update_own" ON public.user_sessions;
CREATE POLICY "sessions_update_own" ON public.user_sessions
  FOR UPDATE USING (user_id = auth.uid());

DROP POLICY IF EXISTS "sessions_delete_own" ON public.user_sessions;
CREATE POLICY "sessions_delete_own" ON public.user_sessions
  FOR DELETE USING (user_id = auth.uid());

COMMENT ON TABLE public.user_sessions IS
  'Suivi des sessions actives par dispositif. Ne pas supprimer sans désactiver RLS d''abord.';
