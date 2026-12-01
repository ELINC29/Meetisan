-- ============================================================
-- Migration 018 — Fidélisation : Home, Équipements, Véhicules,
--                 Maintenance, Garanties, SAV étendu
-- Mission 011 — Fidélisation, rétention, maintenance préventive
-- ⚠️ NE PAS APPLIQUER EN PRODUCTION SANS AUTORISATION EXPLICITE
-- ⚠️ NE JAMAIS RÉINITIALISER LA BASE — migrations additives
-- ============================================================

-- ===================================================================
-- 1. TABLE homes (logements)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.homes (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name            TEXT        NOT NULL,
  home_type       TEXT        NOT NULL DEFAULT 'apartment'
                              CHECK (home_type IN ('apartment','house','villa','studio','office','other')),
  address         TEXT,
  city            TEXT,
  district        TEXT,
  area_sqm        NUMERIC(8,2),
  construction_year INT,
  is_primary      BOOLEAN     NOT NULL DEFAULT FALSE,
  is_archived     BOOLEAN     NOT NULL DEFAULT FALSE,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_homes_user_id    ON public.homes (user_id);
CREATE INDEX IF NOT EXISTS idx_homes_is_primary ON public.homes (user_id, is_primary) WHERE is_primary = TRUE;

-- Un seul logement principal par utilisateur
CREATE UNIQUE INDEX IF NOT EXISTS idx_homes_one_primary
  ON public.homes (user_id) WHERE is_primary = TRUE AND is_archived = FALSE;

DROP TRIGGER IF EXISTS trg_homes_updated_at ON public.homes;
CREATE TRIGGER trg_homes_updated_at
  BEFORE UPDATE ON public.homes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 2. TABLE home_equipment_categories (catégories équipements)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.home_equipment_categories (
  id    SERIAL    PRIMARY KEY,
  code  TEXT      NOT NULL UNIQUE,
  label TEXT      NOT NULL,
  icon  TEXT
);

INSERT INTO public.home_equipment_categories (code, label, icon) VALUES
  ('ac',         'Climatisation',     'thermometer'),
  ('appliance',  'Électroménager',    'zap'),
  ('electrical', 'Électricité',       'plug'),
  ('plumbing',   'Plomberie',         'droplets'),
  ('it',         'Informatique',      'monitor'),
  ('electronics','Électronique',      'cpu'),
  ('security',   'Sécurité',          'shield'),
  ('solar',      'Énergie solaire',   'sun'),
  ('furniture',  'Mobilier',          'armchair'),
  ('vehicle',    'Véhicule',          'car'),
  ('other',      'Autre équipement',  'package')
ON CONFLICT (code) DO NOTHING;

-- ===================================================================
-- 3. TABLE home_equipments (équipements)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.home_equipments (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  home_id         UUID        REFERENCES public.homes(id) ON DELETE SET NULL,
  category_code   TEXT        NOT NULL REFERENCES public.home_equipment_categories(code),
  name            TEXT        NOT NULL,
  brand           TEXT,
  model           TEXT,
  serial_number   TEXT,
  purchase_date   DATE,
  purchase_price  NUMERIC(10,2),
  condition_state TEXT        NOT NULL DEFAULT 'unknown'
                              CHECK (condition_state IN ('new','good','fair','poor','unknown')),
  photo_url       TEXT,
  notes           TEXT,
  is_archived     BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_home_equipments_user_id  ON public.home_equipments (user_id);
CREATE INDEX IF NOT EXISTS idx_home_equipments_home_id  ON public.home_equipments (home_id);
CREATE INDEX IF NOT EXISTS idx_home_equipments_category ON public.home_equipments (category_code);

DROP TRIGGER IF EXISTS trg_home_equipments_updated_at ON public.home_equipments;
CREATE TRIGGER trg_home_equipments_updated_at
  BEFORE UPDATE ON public.home_equipments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 4. TABLE vehicles (véhicules — MEETISAN Auto)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.vehicles (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  brand           TEXT        NOT NULL,
  model           TEXT        NOT NULL,
  year            INT,
  plate           TEXT,                      -- immatriculation facultative
  color           TEXT,
  fuel_type       TEXT        CHECK (fuel_type IN ('petrol','diesel','electric','hybrid','other')),
  mileage_km      INT,
  mileage_date    DATE,                      -- date du relevé kilométrique
  photo_url       TEXT,
  is_primary      BOOLEAN     NOT NULL DEFAULT FALSE,
  is_archived     BOOLEAN     NOT NULL DEFAULT FALSE,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_user_id ON public.vehicles (user_id);

DROP TRIGGER IF EXISTS trg_vehicles_updated_at ON public.vehicles;
CREATE TRIGGER trg_vehicles_updated_at
  BEFORE UPDATE ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 5. TABLE maintenance_reminders (rappels d'entretien)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.maintenance_reminders (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  home_id         UUID        REFERENCES public.homes(id)           ON DELETE SET NULL,
  equipment_id    UUID        REFERENCES public.home_equipments(id) ON DELETE SET NULL,
  vehicle_id      UUID        REFERENCES public.vehicles(id)        ON DELETE SET NULL,
  booking_id      UUID        REFERENCES public.bookings(id)        ON DELETE SET NULL,
  title           TEXT        NOT NULL,
  description     TEXT,
  reminder_type   TEXT        NOT NULL DEFAULT 'custom'
                              CHECK (reminder_type IN (
                                'custom','periodic','warranty_expiry',
                                'mileage','registration','insurance',
                                'technical_check','oil_change','tire',
                                'brake','battery','ac_service','revision'
                              )),
  due_date        DATE,
  due_mileage_km  INT,
  recurrence_days INT,                       -- NULL = non-récurrent
  source          TEXT        NOT NULL DEFAULT 'user'
                              CHECK (source IN ('user','artisan','system')),
  status          TEXT        NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending','done','snoozed','cancelled')),
  snoozed_until   DATE,
  completed_at    TIMESTAMPTZ,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_maint_reminders_user_id    ON public.maintenance_reminders (user_id);
CREATE INDEX IF NOT EXISTS idx_maint_reminders_due_date   ON public.maintenance_reminders (due_date) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_maint_reminders_equipment  ON public.maintenance_reminders (equipment_id) WHERE equipment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_maint_reminders_vehicle    ON public.maintenance_reminders (vehicle_id)   WHERE vehicle_id   IS NOT NULL;

DROP TRIGGER IF EXISTS trg_maint_reminders_updated_at ON public.maintenance_reminders;
CREATE TRIGGER trg_maint_reminders_updated_at
  BEFORE UPDATE ON public.maintenance_reminders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 6. TABLE maintenance_logs (carnet d'entretien)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.maintenance_logs (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  equipment_id    UUID        REFERENCES public.home_equipments(id) ON DELETE SET NULL,
  vehicle_id      UUID        REFERENCES public.vehicles(id)        ON DELETE SET NULL,
  booking_id      UUID        REFERENCES public.bookings(id)        ON DELETE SET NULL,
  reminder_id     UUID        REFERENCES public.maintenance_reminders(id) ON DELETE SET NULL,
  source          TEXT        NOT NULL DEFAULT 'manual'
                              CHECK (source IN ('meetisan','manual')),
  -- source='meetisan' : vérifié via la réservation ; source='manual' : déclaré par l'utilisateur
  date            DATE        NOT NULL DEFAULT CURRENT_DATE,
  professional    TEXT,                      -- nom artisan externe si source='manual'
  artisan_id      UUID        REFERENCES public.artisans(id) ON DELETE SET NULL,
  description     TEXT        NOT NULL,
  parts_replaced  TEXT,
  cost_declared   NUMERIC(10,2),
  next_service_date DATE,
  next_service_mileage INT,
  document_url    TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_maint_logs_user_id     ON public.maintenance_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_maint_logs_equipment   ON public.maintenance_logs (equipment_id) WHERE equipment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_maint_logs_vehicle     ON public.maintenance_logs (vehicle_id)   WHERE vehicle_id   IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_maint_logs_booking     ON public.maintenance_logs (booking_id)   WHERE booking_id   IS NOT NULL;

DROP TRIGGER IF EXISTS trg_maint_logs_updated_at ON public.maintenance_logs;
CREATE TRIGGER trg_maint_logs_updated_at
  BEFORE UPDATE ON public.maintenance_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 7. TABLE warranties (garanties)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.warranties (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  equipment_id    UUID        REFERENCES public.home_equipments(id) ON DELETE SET NULL,
  vehicle_id      UUID        REFERENCES public.vehicles(id)        ON DELETE SET NULL,
  booking_id      UUID        REFERENCES public.bookings(id)        ON DELETE SET NULL,
  artisan_id      UUID        REFERENCES public.artisans(id)        ON DELETE SET NULL,
  warranty_type   TEXT        NOT NULL DEFAULT 'manufacturer'
                              CHECK (warranty_type IN ('manufacturer','artisan','retailer','extended','other')),
  title           TEXT        NOT NULL,
  description     TEXT,
  conditions      TEXT,
  start_date      DATE        NOT NULL,
  end_date        DATE        NOT NULL,
  document_url    TEXT,
  status          TEXT        NOT NULL DEFAULT 'active'
                              CHECK (status IN ('active','expired','claimed','voided')),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT warranties_dates_check CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_warranties_user_id     ON public.warranties (user_id);
CREATE INDEX IF NOT EXISTS idx_warranties_end_date    ON public.warranties (end_date) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_warranties_equipment   ON public.warranties (equipment_id) WHERE equipment_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_warranties_updated_at ON public.warranties;
CREATE TRIGGER trg_warranties_updated_at
  BEFORE UPDATE ON public.warranties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 8. TABLE home_expenses (suivi des dépenses)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.home_expenses (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  home_id         UUID        REFERENCES public.homes(id)             ON DELETE SET NULL,
  vehicle_id      UUID        REFERENCES public.vehicles(id)          ON DELETE SET NULL,
  equipment_id    UUID        REFERENCES public.home_equipments(id)   ON DELETE SET NULL,
  booking_id      UUID        REFERENCES public.bookings(id)          ON DELETE SET NULL,
  expense_type    TEXT        NOT NULL DEFAULT 'service'
                              CHECK (expense_type IN ('service','purchase','repair','insurance','other')),
  category_code   TEXT,
  amount_declared NUMERIC(10,2),
  amount_confirmed NUMERIC(10,2),
  currency        TEXT        NOT NULL DEFAULT 'XOF',
  expense_date    DATE        NOT NULL DEFAULT CURRENT_DATE,
  description     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_home_expenses_user_id ON public.home_expenses (user_id);
CREATE INDEX IF NOT EXISTS idx_home_expenses_date    ON public.home_expenses (user_id, expense_date);

-- ===================================================================
-- 9. RLS — homes
-- ===================================================================
ALTER TABLE public.homes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "homes_select_own"  ON public.homes;
DROP POLICY IF EXISTS "homes_insert_own"  ON public.homes;
DROP POLICY IF EXISTS "homes_update_own"  ON public.homes;
DROP POLICY IF EXISTS "homes_delete_own"  ON public.homes;

CREATE POLICY "homes_select_own" ON public.homes
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "homes_insert_own" ON public.homes
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "homes_update_own" ON public.homes
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "homes_delete_own" ON public.homes
  FOR DELETE USING (user_id = auth.uid());

-- ===================================================================
-- 10. RLS — home_equipments
-- ===================================================================
ALTER TABLE public.home_equipments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "home_equipments_select_own"  ON public.home_equipments;
DROP POLICY IF EXISTS "home_equipments_insert_own"  ON public.home_equipments;
DROP POLICY IF EXISTS "home_equipments_update_own"  ON public.home_equipments;
DROP POLICY IF EXISTS "home_equipments_delete_own"  ON public.home_equipments;

CREATE POLICY "home_equipments_select_own" ON public.home_equipments
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "home_equipments_insert_own" ON public.home_equipments
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "home_equipments_update_own" ON public.home_equipments
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "home_equipments_delete_own" ON public.home_equipments
  FOR DELETE USING (user_id = auth.uid());

-- Catégories : lecture publique
ALTER TABLE public.home_equipment_categories ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "equipment_categories_select" ON public.home_equipment_categories;
CREATE POLICY "equipment_categories_select" ON public.home_equipment_categories
  FOR SELECT USING (TRUE);

-- ===================================================================
-- 11. RLS — vehicles
-- ===================================================================
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "vehicles_select_own"  ON public.vehicles;
DROP POLICY IF EXISTS "vehicles_insert_own"  ON public.vehicles;
DROP POLICY IF EXISTS "vehicles_update_own"  ON public.vehicles;
DROP POLICY IF EXISTS "vehicles_delete_own"  ON public.vehicles;

CREATE POLICY "vehicles_select_own" ON public.vehicles
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "vehicles_insert_own" ON public.vehicles
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "vehicles_update_own" ON public.vehicles
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "vehicles_delete_own" ON public.vehicles
  FOR DELETE USING (user_id = auth.uid());

-- ===================================================================
-- 12. RLS — maintenance_reminders
-- ===================================================================
ALTER TABLE public.maintenance_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "maint_reminders_select_own" ON public.maintenance_reminders;
DROP POLICY IF EXISTS "maint_reminders_insert_own" ON public.maintenance_reminders;
DROP POLICY IF EXISTS "maint_reminders_update_own" ON public.maintenance_reminders;
DROP POLICY IF EXISTS "maint_reminders_delete_own" ON public.maintenance_reminders;

CREATE POLICY "maint_reminders_select_own" ON public.maintenance_reminders
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "maint_reminders_insert_own" ON public.maintenance_reminders
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "maint_reminders_update_own" ON public.maintenance_reminders
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "maint_reminders_delete_own" ON public.maintenance_reminders
  FOR DELETE USING (user_id = auth.uid());

-- ===================================================================
-- 13. RLS — maintenance_logs
-- ===================================================================
ALTER TABLE public.maintenance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "maint_logs_select_own"  ON public.maintenance_logs;
DROP POLICY IF EXISTS "maint_logs_insert_own"  ON public.maintenance_logs;
DROP POLICY IF EXISTS "maint_logs_update_own"  ON public.maintenance_logs;

CREATE POLICY "maint_logs_select_own" ON public.maintenance_logs
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "maint_logs_insert_own" ON public.maintenance_logs
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "maint_logs_update_own" ON public.maintenance_logs
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ===================================================================
-- 14. RLS — warranties
-- ===================================================================
ALTER TABLE public.warranties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "warranties_select_own"  ON public.warranties;
DROP POLICY IF EXISTS "warranties_insert_own"  ON public.warranties;
DROP POLICY IF EXISTS "warranties_update_own"  ON public.warranties;

-- Artisan peut lire ses propres garanties associées aux bookings
CREATE POLICY "warranties_select_own" ON public.warranties
  FOR SELECT USING (
    user_id = auth.uid()
    OR (
      artisan_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.artisans a WHERE a.id = artisan_id AND a.user_id = auth.uid())
    )
  );

CREATE POLICY "warranties_insert_own" ON public.warranties
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "warranties_update_own" ON public.warranties
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ===================================================================
-- 15. RLS — home_expenses
-- ===================================================================
ALTER TABLE public.home_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "home_expenses_select_own" ON public.home_expenses;
DROP POLICY IF EXISTS "home_expenses_insert_own" ON public.home_expenses;

CREATE POLICY "home_expenses_select_own" ON public.home_expenses
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "home_expenses_insert_own" ON public.home_expenses
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- ===================================================================
-- 16. FONCTION get_home_summary(p_home_id UUID)
-- Retourne un résumé d'un logement : équipements, dernières interventions,
-- dépenses totales, prochains entretiens.
-- ===================================================================
CREATE OR REPLACE FUNCTION public.get_home_summary(p_home_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_home         public.homes%ROWTYPE;
  v_equipment_count INT;
  v_total_expenses  NUMERIC;
  v_upcoming_count  INT;
BEGIN
  SELECT * INTO v_home FROM public.homes WHERE id = p_home_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'not_found');
  END IF;
  IF v_home.user_id <> auth.uid() THEN
    RETURN jsonb_build_object('success', false, 'reason', 'forbidden');
  END IF;

  SELECT COUNT(*) INTO v_equipment_count
    FROM public.home_equipments WHERE home_id = p_home_id AND is_archived = FALSE;

  SELECT COALESCE(SUM(COALESCE(amount_confirmed, amount_declared)), 0) INTO v_total_expenses
    FROM public.home_expenses WHERE home_id = p_home_id;

  SELECT COUNT(*) INTO v_upcoming_count
    FROM public.maintenance_reminders
   WHERE home_id = p_home_id
     AND status = 'pending'
     AND (due_date IS NULL OR due_date >= CURRENT_DATE);

  RETURN jsonb_build_object(
    'success', true,
    'home', row_to_json(v_home),
    'equipment_count', v_equipment_count,
    'total_expenses_xof', v_total_expenses,
    'upcoming_reminders', v_upcoming_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_home_summary(UUID) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_home_summary(UUID) TO authenticated;

-- ===================================================================
-- 17. FONCTION get_budget_summary(p_year INT, p_month INT)
-- Résumé des dépenses pour le dashboard budget client.
-- ===================================================================
CREATE OR REPLACE FUNCTION public.get_budget_summary(
  p_year  INT DEFAULT EXTRACT(YEAR FROM now())::INT,
  p_month INT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_uid        UUID;
  v_start_date DATE;
  v_end_date   DATE;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'unauthenticated');
  END IF;

  IF p_month IS NOT NULL THEN
    v_start_date := make_date(p_year, p_month, 1);
    v_end_date   := (v_start_date + INTERVAL '1 month' - INTERVAL '1 day')::DATE;
  ELSE
    v_start_date := make_date(p_year, 1, 1);
    v_end_date   := make_date(p_year, 12, 31);
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'success', true,
      'period_start', v_start_date,
      'period_end',   v_end_date,
      'total_declared', COALESCE(SUM(amount_declared), 0),
      'total_confirmed', COALESCE(SUM(amount_confirmed), 0),
      'by_type', (
        SELECT jsonb_object_agg(expense_type, total)
        FROM (
          SELECT expense_type, SUM(COALESCE(amount_confirmed, amount_declared)) AS total
          FROM public.home_expenses
          WHERE user_id = v_uid
            AND expense_date BETWEEN v_start_date AND v_end_date
          GROUP BY expense_type
        ) t
      )
    )
    FROM public.home_expenses
    WHERE user_id = v_uid
      AND expense_date BETWEEN v_start_date AND v_end_date
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_budget_summary(INT, INT) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_budget_summary(INT, INT) TO authenticated;

-- ===================================================================
-- RÉSUMÉ
-- ===================================================================
-- TABLE homes                 — logements (RLS owner-only, adresses privées)
-- TABLE home_equipment_categories — catégories (lecture publique)
-- TABLE home_equipments       — inventaire équipements (RLS owner-only)
-- TABLE vehicles              — véhicules (RLS owner-only)
-- TABLE maintenance_reminders — rappels entretien (RLS owner-only)
-- TABLE maintenance_logs      — carnet d'entretien (RLS owner-only)
-- TABLE warranties            — garanties (RLS owner + artisan)
-- TABLE home_expenses         — dépenses (RLS owner-only)
-- FUNCTION get_home_summary   — résumé logement (SECURITY DEFINER)
-- FUNCTION get_budget_summary — résumé dépenses (SECURITY DEFINER)
-- ===================================================================
