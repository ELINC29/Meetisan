-- ============================================================
-- MEETISAN — LOT 23 : Correctif trigger handle_new_user
-- Mission 015-B — Corrige "Database error saving new user"
-- ============================================================
-- Problème : Le trigger insère uniquement (id) dans profiles pour les clients.
-- Si profiles a des colonnes NOT NULL (full_name, phone) sans valeur par défaut,
-- l'INSERT échoue → Supabase retourne "Database error saving new user".
--
-- Correctif : lire full_name et phone depuis raw_user_meta_data
-- (transmis par register.tsx via supabase.auth.signUp options.data).
-- Colonnes confirmées dans la codebase : id, full_name, phone, avatar_url.
--
-- ⚠️ À appliquer manuellement dans le SQL Editor du Supabase Dashboard.
-- ⚠️ NE PAS appliquer en production sans autorisation explicite.
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_type      text;
  v_full_name text;
  v_phone     text;
BEGIN
  v_type      := NEW.raw_user_meta_data->>'type';
  v_full_name := NEW.raw_user_meta_data->>'full_name';
  v_phone     := NEW.raw_user_meta_data->>'phone';

  IF v_type = 'artisan' THEN
    -- Ligne artisan minimale — register.tsx complète via UPDATE ensuite
    INSERT INTO public.artisans (user_id, verification_status, is_verified)
    VALUES (NEW.id, 'none', false)
    ON CONFLICT (user_id) DO NOTHING;
  ELSE
    -- Profil client avec full_name et phone depuis raw_user_meta_data
    INSERT INTO public.profiles (id, full_name, phone)
    VALUES (NEW.id, v_full_name, v_phone)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- Le trigger on_auth_user_created existe déjà sur auth.users — pas besoin de le recréer.
