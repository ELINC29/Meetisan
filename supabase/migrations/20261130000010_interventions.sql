-- Migration 010 — Interventions, photos, confirmations, planification
-- LOTs 5, 9, 10, 11, 13, 14

-- ═══════════════════════════════════════════════════════════════════
-- 1. DISPONIBILITÉS ARTISAN (LOT 5)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.artisan_schedules (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id      UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  day_of_week     SMALLINT    NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),  -- 0=dim, 1=lun…
  start_time      TIME        NOT NULL,
  end_time        TIME        NOT NULL,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (artisan_id, day_of_week)
);

ALTER TABLE public.artisan_schedules ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.artisan_unavailability (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id      UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  start_at        TIMESTAMPTZ NOT NULL,
  end_at          TIMESTAMPTZ NOT NULL,
  reason          TEXT,
  is_holiday      BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT avail_range_check CHECK (end_at > start_at)
);

ALTER TABLE public.artisan_unavailability ENABLE ROW LEVEL SECURITY;

-- RLS artisan_schedules
DROP POLICY IF EXISTS "as_select_public"  ON public.artisan_schedules;
DROP POLICY IF EXISTS "as_write_artisan"  ON public.artisan_schedules;
CREATE POLICY "as_select_public"  ON public.artisan_schedules FOR SELECT USING (TRUE);
CREATE POLICY "as_write_artisan"  ON public.artisan_schedules FOR ALL
  USING (artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid()));

-- RLS artisan_unavailability
DROP POLICY IF EXISTS "au_select_public"  ON public.artisan_unavailability;
DROP POLICY IF EXISTS "au_write_artisan"  ON public.artisan_unavailability;
CREATE POLICY "au_select_public"  ON public.artisan_unavailability FOR SELECT USING (TRUE);
CREATE POLICY "au_write_artisan"  ON public.artisan_unavailability FOR ALL
  USING (artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid()));

CREATE INDEX IF NOT EXISTS artisan_sched_artisan_idx ON public.artisan_schedules (artisan_id);
CREATE INDEX IF NOT EXISTS artisan_unavail_range_idx ON public.artisan_unavailability (artisan_id, start_at, end_at);

-- ═══════════════════════════════════════════════════════════════════
-- 2. INTERVENTIONS (LOT 9)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.interventions (
  id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id                  UUID        NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  artisan_id                  UUID        NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  client_id                   UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status                      TEXT        NOT NULL DEFAULT 'scheduled'
                              CHECK (status IN ('scheduled','on_the_way','arrived','in_progress',
                                                'completion_pending','completed','disputed','cancelled')),
  -- Codes de confirmation (LOT 10)
  start_code                  TEXT,         -- hashé côté serveur idéalement, ici stocké temporairement
  start_code_expires_at       TIMESTAMPTZ,
  start_code_attempts         SMALLINT    NOT NULL DEFAULT 0,
  end_code                    TEXT,
  end_code_expires_at         TIMESTAMPTZ,
  end_code_attempts           SMALLINT    NOT NULL DEFAULT 0,
  -- Confirmations bilatérales
  start_confirmed_by_artisan  BOOLEAN     NOT NULL DEFAULT FALSE,
  start_confirmed_by_client   BOOLEAN     NOT NULL DEFAULT FALSE,
  end_confirmed_by_artisan    BOOLEAN     NOT NULL DEFAULT FALSE,
  end_confirmed_by_client     BOOLEAN     NOT NULL DEFAULT FALSE,
  -- Horodatages métier
  scheduled_at                TIMESTAMPTZ,
  artisan_departed_at         TIMESTAMPTZ,
  artisan_arrived_at          TIMESTAMPTZ,
  work_started_at             TIMESTAMPTZ,
  work_ended_at               TIMESTAMPTZ,
  client_confirmed_at         TIMESTAMPTZ,
  closed_at                   TIMESTAMPTZ,
  -- Notes
  artisan_notes               TEXT,
  client_notes                TEXT,
  dispute_reason              TEXT,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.interventions ENABLE ROW LEVEL SECURITY;

-- Auto-updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS interventions_updated_at ON public.interventions;
CREATE TRIGGER interventions_updated_at
  BEFORE UPDATE ON public.interventions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ═══════════════════════════════════════════════════════════════════
-- 3. FONCTION : génération du code de confirmation (LOT 10)
-- Code 6 chiffres, durée de validité 30 min, max 3 tentatives
-- ═══════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.generate_intervention_code(
  p_intervention_id UUID,
  p_code_type TEXT  -- 'start' ou 'end'
) RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_code TEXT;
BEGIN
  v_code := lpad(floor(random() * 1000000)::TEXT, 6, '0');

  IF p_code_type = 'start' THEN
    UPDATE public.interventions SET
      start_code            = v_code,
      start_code_expires_at = now() + INTERVAL '30 minutes',
      start_code_attempts   = 0
    WHERE id = p_intervention_id AND status IN ('scheduled', 'on_the_way', 'arrived');
  ELSIF p_code_type = 'end' THEN
    UPDATE public.interventions SET
      end_code            = v_code,
      end_code_expires_at = now() + INTERVAL '30 minutes',
      end_code_attempts   = 0
    WHERE id = p_intervention_id AND status = 'in_progress';
  ELSE
    RAISE EXCEPTION 'code_type invalide : %', p_code_type;
  END IF;

  RETURN v_code;
END;
$$;

-- ═══════════════════════════════════════════════════════════════════
-- 4. FONCTION : vérification du code de confirmation (LOT 10)
-- ═══════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.verify_intervention_code(
  p_intervention_id UUID,
  p_code_type TEXT,
  p_submitted_code TEXT,
  p_verified_by_role TEXT  -- 'client' ou 'artisan'
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_intervention public.interventions%ROWTYPE;
  v_stored_code TEXT;
  v_expires_at  TIMESTAMPTZ;
  v_attempts    SMALLINT;
BEGIN
  SELECT * INTO v_intervention FROM public.interventions WHERE id = p_intervention_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'intervention_not_found');
  END IF;

  IF p_code_type = 'start' THEN
    v_stored_code := v_intervention.start_code;
    v_expires_at  := v_intervention.start_code_expires_at;
    v_attempts    := v_intervention.start_code_attempts;
  ELSE
    v_stored_code := v_intervention.end_code;
    v_expires_at  := v_intervention.end_code_expires_at;
    v_attempts    := v_intervention.end_code_attempts;
  END IF;

  IF v_stored_code IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'no_code_generated');
  END IF;

  IF v_attempts >= 3 THEN
    RETURN jsonb_build_object('success', false, 'reason', 'max_attempts_reached');
  END IF;

  IF now() > v_expires_at THEN
    RETURN jsonb_build_object('success', false, 'reason', 'code_expired');
  END IF;

  -- Incrémenter les tentatives
  IF p_code_type = 'start' THEN
    UPDATE public.interventions SET start_code_attempts = start_code_attempts + 1 WHERE id = p_intervention_id;
  ELSE
    UPDATE public.interventions SET end_code_attempts = end_code_attempts + 1 WHERE id = p_intervention_id;
  END IF;

  IF p_submitted_code != v_stored_code THEN
    RETURN jsonb_build_object('success', false, 'reason', 'wrong_code');
  END IF;

  -- Marquer la confirmation
  IF p_code_type = 'start' AND p_verified_by_role = 'client' THEN
    UPDATE public.interventions SET
      start_confirmed_by_client = TRUE,
      start_code = NULL  -- invalider le code après usage
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'start' AND p_verified_by_role = 'artisan' THEN
    UPDATE public.interventions SET
      start_confirmed_by_artisan = TRUE,
      start_code = NULL
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'end' AND p_verified_by_role = 'client' THEN
    UPDATE public.interventions SET
      end_confirmed_by_client = TRUE,
      end_code = NULL,
      client_confirmed_at = now()
    WHERE id = p_intervention_id;
  ELSIF p_code_type = 'end' AND p_verified_by_role = 'artisan' THEN
    UPDATE public.interventions SET
      end_confirmed_by_artisan = TRUE,
      end_code = NULL
    WHERE id = p_intervention_id;
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- ═══════════════════════════════════════════════════════════════════
-- 5. PHOTOS D'INTERVENTION (LOT 11)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.intervention_photos (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  intervention_id     UUID        NOT NULL REFERENCES public.interventions(id) ON DELETE CASCADE,
  booking_id          UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  uploader_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  photo_type          TEXT        NOT NULL DEFAULT 'problem'
                      CHECK (photo_type IN ('problem','before','during','after','document')),
  storage_path        TEXT        NOT NULL,
  size_bytes          INTEGER     CHECK (size_bytes > 0 AND size_bytes <= 10485760),  -- max 10MB
  mime_type           TEXT        CHECK (mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.intervention_photos ENABLE ROW LEVEL SECURITY;

-- RLS : lecture réservée aux participants + admins
DROP POLICY IF EXISTS "ip_select_participant" ON public.intervention_photos;
CREATE POLICY "ip_select_participant" ON public.intervention_photos
  FOR SELECT USING (
    uploader_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = intervention_photos.booking_id
        AND (
          b.client_id = auth.uid()
          OR b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        )
    )
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

-- Insertion : uniquement participants actifs
DROP POLICY IF EXISTS "ip_insert_participant" ON public.intervention_photos;
CREATE POLICY "ip_insert_participant" ON public.intervention_photos
  FOR INSERT WITH CHECK (
    uploader_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.interventions i
      JOIN public.bookings b ON b.id = i.booking_id
      WHERE i.id = intervention_photos.intervention_id
        AND i.status IN ('arrived','in_progress','completion_pending')
        AND (
          b.client_id = auth.uid()
          OR b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        )
    )
  );

-- Suppression : uploader uniquement
DROP POLICY IF EXISTS "ip_delete_uploader" ON public.intervention_photos;
CREATE POLICY "ip_delete_uploader" ON public.intervention_photos
  FOR DELETE USING (uploader_id = auth.uid());

CREATE INDEX IF NOT EXISTS ip_intervention_id_idx ON public.intervention_photos (intervention_id);
CREATE INDEX IF NOT EXISTS ip_booking_id_idx      ON public.intervention_photos (booking_id);

-- ═══════════════════════════════════════════════════════════════════
-- 6. AVENANTS (LOT 12)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.booking_amendments (
  id                        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id                UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  quote_id                  UUID        REFERENCES public.quotes(id) ON DELETE SET NULL,
  created_by                UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason                    TEXT        NOT NULL,
  additional_description    TEXT,
  additional_amount_fcfa    INTEGER     NOT NULL DEFAULT 0 CHECK (additional_amount_fcfa >= 0),
  additional_duration_hours NUMERIC(6,2),
  status                    TEXT        NOT NULL DEFAULT 'pending'
                            CHECK (status IN ('pending','accepted','rejected')),
  responded_by              UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  responded_at              TIMESTAMPTZ,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.booking_amendments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ba_select_participant" ON public.booking_amendments;
CREATE POLICY "ba_select_participant" ON public.booking_amendments
  FOR SELECT USING (
    created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_amendments.booking_id
        AND (
          b.client_id = auth.uid()
          OR b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        )
    )
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

DROP POLICY IF EXISTS "ba_insert_artisan" ON public.booking_amendments;
CREATE POLICY "ba_insert_artisan" ON public.booking_amendments
  FOR INSERT WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_amendments.booking_id
        AND b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        AND b.status = 'in_progress'
    )
  );

DROP POLICY IF EXISTS "ba_update_client" ON public.booking_amendments;
CREATE POLICY "ba_update_client" ON public.booking_amendments
  FOR UPDATE USING (
    status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_amendments.booking_id AND b.client_id = auth.uid()
    )
  ) WITH CHECK (
    status IN ('accepted', 'rejected')
  );

CREATE INDEX IF NOT EXISTS ba_booking_id_idx ON public.booking_amendments (booking_id);

-- ═══════════════════════════════════════════════════════════════════
-- 7. ANNULATIONS (LOT 13)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.booking_cancellations (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id      UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  cancelled_by    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cancelled_role  TEXT        NOT NULL CHECK (cancelled_role IN ('client','artisan','admin')),
  reason          TEXT        NOT NULL,
  reschedule_date DATE,
  reschedule_slot TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.booking_cancellations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bc_select_participant" ON public.booking_cancellations;
CREATE POLICY "bc_select_participant" ON public.booking_cancellations
  FOR SELECT USING (
    cancelled_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_cancellations.booking_id
        AND (
          b.client_id = auth.uid()
          OR b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        )
    )
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

DROP POLICY IF EXISTS "bc_insert_participant" ON public.booking_cancellations;
CREATE POLICY "bc_insert_participant" ON public.booking_cancellations
  FOR INSERT WITH CHECK (
    cancelled_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_cancellations.booking_id
        AND (b.client_id = auth.uid() OR b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid()))
    )
  );

CREATE INDEX IF NOT EXISTS bc_booking_id_idx ON public.booking_cancellations (booking_id);

-- ═══════════════════════════════════════════════════════════════════
-- 8. DÉCLARATIONS DE RÈGLEMENT (LOT 14)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.payment_declarations (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id        UUID        NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  declared_by       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  declared_role     TEXT        NOT NULL CHECK (declared_role IN ('client','artisan')),
  confirmed_by      UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  amount_fcfa       INTEGER     NOT NULL CHECK (amount_fcfa > 0),
  payment_method    TEXT        NOT NULL DEFAULT 'cash'
                    CHECK (payment_method IN ('cash','wave','orange_money','bank_transfer','other')),
  declared_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at      TIMESTAMPTZ,
  status            TEXT        NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','confirmed','disputed')),
  notes             TEXT,
  reference_external TEXT
);

ALTER TABLE public.payment_declarations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pd_select_participant" ON public.payment_declarations;
CREATE POLICY "pd_select_participant" ON public.payment_declarations
  FOR SELECT USING (
    declared_by = auth.uid()
    OR confirmed_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payment_declarations.booking_id
        AND (
          b.client_id = auth.uid()
          OR b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        )
    )
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

DROP POLICY IF EXISTS "pd_insert_participant" ON public.payment_declarations;
CREATE POLICY "pd_insert_participant" ON public.payment_declarations
  FOR INSERT WITH CHECK (
    declared_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payment_declarations.booking_id
        AND b.status IN ('completed', 'closed')
        AND (
          b.client_id = auth.uid()
          OR b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS "pd_confirm" ON public.payment_declarations;
CREATE POLICY "pd_confirm" ON public.payment_declarations
  FOR UPDATE USING (
    status = 'pending'
    AND declared_by != auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = payment_declarations.booking_id
        AND (
          b.client_id = auth.uid()
          OR b.artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
        )
    )
  ) WITH CHECK (status IN ('confirmed','disputed'));

CREATE INDEX IF NOT EXISTS pd_booking_id_idx ON public.payment_declarations (booking_id);

-- ═══════════════════════════════════════════════════════════════════
-- RLS sur interventions
-- ═══════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "interventions_select_participant" ON public.interventions;
CREATE POLICY "interventions_select_participant" ON public.interventions
  FOR SELECT USING (
    client_id = auth.uid()
    OR artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

DROP POLICY IF EXISTS "interventions_update_participant" ON public.interventions;
CREATE POLICY "interventions_update_participant" ON public.interventions
  FOR UPDATE USING (
    client_id = auth.uid()
    OR artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = auth.uid() AND au.is_active)
  );

DROP POLICY IF EXISTS "interventions_insert_artisan" ON public.interventions;
CREATE POLICY "interventions_insert_artisan" ON public.interventions
  FOR INSERT WITH CHECK (
    artisan_id IN (SELECT a.id FROM public.artisans a WHERE a.user_id = auth.uid())
  );

CREATE INDEX IF NOT EXISTS interventions_booking_id_idx  ON public.interventions (booking_id);
CREATE INDEX IF NOT EXISTS interventions_artisan_id_idx  ON public.interventions (artisan_id);
CREATE INDEX IF NOT EXISTS interventions_client_id_idx   ON public.interventions (client_id);
CREATE INDEX IF NOT EXISTS interventions_status_idx      ON public.interventions (status);

-- GRANTS
GRANT EXECUTE ON FUNCTION public.generate_intervention_code(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_intervention_code(UUID, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_quote_reference() TO authenticated;

-- ═══════════════════════════════════════════════════════════════════
-- RÉSUMÉ
-- • artisan_schedules / artisan_unavailability : calendrier artisan
-- • interventions : timeline + codes de confirmation bilatéraux
-- • intervention_photos : storage privé, accès limité aux participants
-- • booking_amendments : avenants avec acceptation client obligatoire
-- • booking_cancellations : annulations tracées
-- • payment_declarations : règlements déclarés (non vérifiés par MEETISAN)
-- ═══════════════════════════════════════════════════════════════════
