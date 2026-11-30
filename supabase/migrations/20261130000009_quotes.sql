-- Migration 009 — Devis (LOT 7)
-- Tables : quotes, quote_items

-- ═══════════════════════════════════════════════════════════════════
-- 1. TABLE quotes (devis professionnels)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.quotes (
  id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  reference               TEXT        NOT NULL UNIQUE,  -- ex: DEV-2026-001234
  booking_id              UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  artisan_id              UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  client_id               UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_quote_id         UUID        REFERENCES public.quotes(id) ON DELETE SET NULL,
  version                 INTEGER     NOT NULL DEFAULT 1,
  status                  TEXT        NOT NULL DEFAULT 'draft'
                          CHECK (status IN ('draft','sent','accepted','rejected','expired','superseded')),
  description             TEXT,
  conditions              TEXT,
  warranty_description    TEXT,
  valid_until             TIMESTAMPTZ,
  estimated_duration_hours NUMERIC(6,2),
  -- Montants en FCFA (entiers)
  subtotal_labor_fcfa     INTEGER     NOT NULL DEFAULT 0 CHECK (subtotal_labor_fcfa >= 0),
  subtotal_material_fcfa  INTEGER     NOT NULL DEFAULT 0 CHECK (subtotal_material_fcfa >= 0),
  subtotal_travel_fcfa    INTEGER     NOT NULL DEFAULT 0 CHECK (subtotal_travel_fcfa >= 0),
  discount_amount_fcfa    INTEGER     NOT NULL DEFAULT 0 CHECK (discount_amount_fcfa >= 0),
  total_amount_fcfa       INTEGER     NOT NULL DEFAULT 0 CHECK (total_amount_fcfa >= 0),
  -- Horodatages
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at                 TIMESTAMPTZ,
  responded_at            TIMESTAMPTZ,
  expired_at              TIMESTAMPTZ,
  CONSTRAINT quotes_version_positive CHECK (version >= 1)
);

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;

-- ═══════════════════════════════════════════════════════════════════
-- 2. TABLE quote_items (lignes de devis)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.quote_items (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id        UUID        NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  item_type       TEXT        NOT NULL DEFAULT 'labor'
                  CHECK (item_type IN ('labor', 'material', 'travel', 'other')),
  description     TEXT        NOT NULL,
  quantity        NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_fcfa INTEGER     NOT NULL DEFAULT 0 CHECK (unit_price_fcfa >= 0),
  total_price_fcfa INTEGER    NOT NULL DEFAULT 0 CHECK (total_price_fcfa >= 0),
  sort_order      INTEGER     NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;

-- ═══════════════════════════════════════════════════════════════════
-- 3. FONCTION : génération de référence unique
-- ═══════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.generate_quote_reference()
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_year  TEXT  := to_char(now(), 'YYYY');
  v_seq   TEXT;
  v_ref   TEXT;
  v_count INTEGER := 0;
BEGIN
  LOOP
    v_count := v_count + 1;
    v_seq   := lpad(floor(random() * 999999 + 1)::TEXT, 6, '0');
    v_ref   := 'DEV-' || v_year || '-' || v_seq;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.quotes WHERE reference = v_ref);
    IF v_count > 20 THEN
      RAISE EXCEPTION 'Impossible de générer une référence unique après 20 tentatives';
    END IF;
  END LOOP;
  RETURN v_ref;
END;
$$;

-- Auto-génération de référence
CREATE OR REPLACE FUNCTION public.set_quote_reference()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
BEGIN
  IF NEW.reference IS NULL OR NEW.reference = '' THEN
    NEW.reference := public.generate_quote_reference();
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS quote_reference_trigger ON public.quotes;
CREATE TRIGGER quote_reference_trigger
  BEFORE INSERT OR UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.set_quote_reference();

-- ═══════════════════════════════════════════════════════════════════
-- 4. TRIGGER : protection d'immutabilité des devis acceptés
-- Un devis accepté ne peut plus être modifié (sauf statut → expired/superseded)
-- ═══════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.protect_accepted_quote()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
BEGIN
  IF OLD.status = 'accepted' THEN
    -- Seuls les champs de transition vers terminal sont permis
    IF NEW.status NOT IN ('accepted', 'expired', 'superseded', 'disputed') THEN
      RAISE EXCEPTION 'Un devis accepté ne peut pas être modifié (statut : accepted)'
        USING ERRCODE = 'P0001';
    END IF;
    -- Protéger les montants et lignes
    IF NEW.total_amount_fcfa != OLD.total_amount_fcfa
       OR NEW.discount_amount_fcfa != OLD.discount_amount_fcfa
       OR NEW.subtotal_labor_fcfa != OLD.subtotal_labor_fcfa THEN
      RAISE EXCEPTION 'Les montants d''un devis accepté sont immuables'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS quote_immutability_trigger ON public.quotes;
CREATE TRIGGER quote_immutability_trigger
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.protect_accepted_quote();

-- ═══════════════════════════════════════════════════════════════════
-- 5. RECALCUL AUTOMATIQUE DES TOTAUX
-- ═══════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.recalculate_quote_totals()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
BEGIN
  UPDATE public.quotes SET
    subtotal_labor_fcfa    = COALESCE((SELECT SUM(total_price_fcfa) FROM public.quote_items WHERE quote_id = COALESCE(NEW.quote_id, OLD.quote_id) AND item_type = 'labor'), 0),
    subtotal_material_fcfa = COALESCE((SELECT SUM(total_price_fcfa) FROM public.quote_items WHERE quote_id = COALESCE(NEW.quote_id, OLD.quote_id) AND item_type = 'material'), 0),
    subtotal_travel_fcfa   = COALESCE((SELECT SUM(total_price_fcfa) FROM public.quote_items WHERE quote_id = COALESCE(NEW.quote_id, OLD.quote_id) AND item_type = 'travel'), 0),
    total_amount_fcfa      = GREATEST(0,
      COALESCE((SELECT SUM(total_price_fcfa) FROM public.quote_items WHERE quote_id = COALESCE(NEW.quote_id, OLD.quote_id)), 0)
      - COALESCE((SELECT discount_amount_fcfa FROM public.quotes WHERE id = COALESCE(NEW.quote_id, OLD.quote_id)), 0)
    )
  WHERE id = COALESCE(NEW.quote_id, OLD.quote_id);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS quote_items_total_trigger ON public.quote_items;
CREATE TRIGGER quote_items_total_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.quote_items
  FOR EACH ROW EXECUTE FUNCTION public.recalculate_quote_totals();

-- ═══════════════════════════════════════════════════════════════════
-- 6. RLS SUR quotes
-- ═══════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "quotes_select_participant" ON public.quotes;
CREATE POLICY "quotes_select_participant" ON public.quotes
  FOR SELECT USING (
    client_id = auth.uid()
    OR artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

DROP POLICY IF EXISTS "quotes_insert_artisan" ON public.quotes;
CREATE POLICY "quotes_insert_artisan" ON public.quotes
  FOR INSERT WITH CHECK (
    artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
    AND status IN ('draft', 'sent')
  );

DROP POLICY IF EXISTS "quotes_update_artisan" ON public.quotes;
CREATE POLICY "quotes_update_artisan" ON public.quotes
  FOR UPDATE USING (
    artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
  ) WITH CHECK (
    artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "quotes_update_client" ON public.quotes;
CREATE POLICY "quotes_update_client" ON public.quotes
  FOR UPDATE USING (
    client_id = auth.uid()
    AND status = 'sent'
  ) WITH CHECK (
    client_id = auth.uid()
    AND status IN ('accepted', 'rejected')
  );

-- ═══════════════════════════════════════════════════════════════════
-- 7. RLS SUR quote_items
-- ═══════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "qi_select_participant" ON public.quote_items;
CREATE POLICY "qi_select_participant" ON public.quote_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = quote_items.quote_id
        AND (
          q.client_id = auth.uid()
          OR q.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
          OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
        )
    )
  );

DROP POLICY IF EXISTS "qi_write_artisan" ON public.quote_items;
CREATE POLICY "qi_write_artisan" ON public.quote_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      WHERE q.id = quote_items.quote_id
        AND q.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        AND q.status IN ('draft')  -- seul brouillon modifiable
    )
  );

-- ═══════════════════════════════════════════════════════════════════
-- 8. INDEX
-- ═══════════════════════════════════════════════════════════════════

CREATE INDEX IF NOT EXISTS quotes_booking_id_idx    ON public.quotes (booking_id);
CREATE INDEX IF NOT EXISTS quotes_artisan_id_idx    ON public.quotes (artisan_id);
CREATE INDEX IF NOT EXISTS quotes_client_id_idx     ON public.quotes (client_id);
CREATE INDEX IF NOT EXISTS quotes_status_idx        ON public.quotes (status);
CREATE INDEX IF NOT EXISTS quotes_valid_until_idx   ON public.quotes (valid_until) WHERE status = 'sent';
CREATE INDEX IF NOT EXISTS qi_quote_id_idx          ON public.quote_items (quote_id);

-- ═══════════════════════════════════════════════════════════════════
-- RÉSUMÉ
-- • quotes : cycle complet draft → sent → accepted/rejected/expired/superseded
-- • quote_items : lignes labor/material/travel/other avec recalcul auto
-- • Protection d'immutabilité sur devis acceptés
-- • RLS : artisan écrit, client lit + répond, admin lit
-- ═══════════════════════════════════════════════════════════════════
