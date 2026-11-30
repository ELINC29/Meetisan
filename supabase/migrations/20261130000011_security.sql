-- LOT 17 — Sécurité complémentaire Mission 008
-- Hardening RLS, indexes, audit, anti-spam, contraintes additionnelles
-- NE PAS appliquer sur la production sans autorisation explicite.

-- ===================================================================
-- 1. INDEXES DE PERFORMANCE (sur nouvelles tables Mission 008)
-- ===================================================================

CREATE INDEX IF NOT EXISTS idx_booking_status_history_booking
  ON booking_status_history(booking_id);

CREATE INDEX IF NOT EXISTS idx_booking_status_history_created
  ON booking_status_history(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_quotes_booking
  ON quotes(booking_id);

CREATE INDEX IF NOT EXISTS idx_quotes_artisan_status
  ON quotes(artisan_id, status);

CREATE INDEX IF NOT EXISTS idx_quote_items_quote
  ON quote_items(quote_id);

CREATE INDEX IF NOT EXISTS idx_interventions_booking
  ON interventions(booking_id);

CREATE INDEX IF NOT EXISTS idx_interventions_status
  ON interventions(status);

CREATE INDEX IF NOT EXISTS idx_intervention_photos_intervention
  ON intervention_photos(intervention_id);

CREATE INDEX IF NOT EXISTS idx_payment_declarations_booking
  ON payment_declarations(booking_id);

CREATE INDEX IF NOT EXISTS idx_booking_amendments_booking
  ON booking_amendments(booking_id);

CREATE INDEX IF NOT EXISTS idx_artisan_schedules_artisan
  ON artisan_schedules(artisan_id);

CREATE INDEX IF NOT EXISTS idx_artisan_unavailability_artisan_range
  ON artisan_unavailability(artisan_id, start_at, end_at);

-- Index sur bookings pour les requêtes communes
CREATE INDEX IF NOT EXISTS idx_bookings_client_status
  ON bookings(client_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_artisan_status
  ON bookings(artisan_id, status);

CREATE INDEX IF NOT EXISTS idx_bookings_idempotency
  ON bookings(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- ===================================================================
-- 2. ANTI-SPAM : LIMITES SUR LES CRÉATIONS
-- ===================================================================

-- Limite : max 10 réservations "pending" par client simultanément
CREATE OR REPLACE FUNCTION check_client_pending_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_count INT;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM bookings
  WHERE client_id = NEW.client_id
    AND status = 'pending';

  IF v_count >= 10 THEN
    RAISE EXCEPTION 'Limite atteinte : 10 demandes en attente maximum par client';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_client_pending_limit ON bookings;
CREATE TRIGGER trg_check_client_pending_limit
  BEFORE INSERT ON bookings
  FOR EACH ROW
  WHEN (NEW.status = 'pending')
  EXECUTE FUNCTION check_client_pending_limit();

-- Limite : max 3 tentatives de code en 30 min (déjà dans verify_intervention_code,
-- ici on ajoute une contrainte CHECK côté colonne)
-- Note : start_code_attempts et end_code_attempts ont déjà CHECK >= 0 dans la migration 010.
-- Ajout d'une contrainte max pour robustesse supplémentaire :
ALTER TABLE interventions
  DROP CONSTRAINT IF EXISTS chk_start_code_attempts_max,
  ADD CONSTRAINT chk_start_code_attempts_max CHECK (start_code_attempts <= 10);

ALTER TABLE interventions
  DROP CONSTRAINT IF EXISTS chk_end_code_attempts_max,
  ADD CONSTRAINT chk_end_code_attempts_max CHECK (end_code_attempts <= 10);

-- ===================================================================
-- 3. AUDIT LOG ÉTENDU POUR MISSION 008
-- ===================================================================

-- La table admin_audit_log existe depuis Mission 006.
-- On ajoute des entrées automatiques sur les événements sensibles de Mission 008.

-- Audit sur les déclarations de paiement confirmées
CREATE OR REPLACE FUNCTION audit_payment_confirmation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  IF OLD.status = 'pending' AND NEW.status = 'confirmed' THEN
    INSERT INTO admin_audit_log(
      admin_id, action, entity_type, entity_id, details
    )
    SELECT
      auth.uid(),
      'payment_confirmed',
      'payment_declaration',
      NEW.id,
      jsonb_build_object(
        'booking_id', NEW.booking_id,
        'amount_fcfa', NEW.amount_fcfa,
        'payment_method', NEW.payment_method,
        'confirmed_at', NOW()
      )
    WHERE auth.uid() IS NOT NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_payment_confirmation ON payment_declarations;
CREATE TRIGGER trg_audit_payment_confirmation
  AFTER UPDATE ON payment_declarations
  FOR EACH ROW
  EXECUTE FUNCTION audit_payment_confirmation();

-- ===================================================================
-- 4. CONTRAINTES D'INTÉGRITÉ ADDITIONNELLES
-- ===================================================================

-- Une intervention ne peut pas avoir started_at > ended_at
ALTER TABLE interventions
  DROP CONSTRAINT IF EXISTS chk_intervention_dates_order;

ALTER TABLE interventions
  ADD CONSTRAINT chk_intervention_dates_order
  CHECK (
    started_at IS NULL OR ended_at IS NULL OR started_at <= ended_at
  );

-- Une indisponibilité ne peut pas avoir start_at > end_at (déjà dans migration 010,
-- mais on renforce avec un nom canonique)
ALTER TABLE artisan_unavailability
  DROP CONSTRAINT IF EXISTS chk_unavailability_dates_order;

ALTER TABLE artisan_unavailability
  ADD CONSTRAINT chk_unavailability_dates_order
  CHECK (start_at < end_at);

-- Un devis doit avoir un montant total >= 0
ALTER TABLE quotes
  DROP CONSTRAINT IF EXISTS chk_quotes_total_non_negative;

ALTER TABLE quotes
  ADD CONSTRAINT chk_quotes_total_non_negative
  CHECK (total_amount_fcfa >= 0);

-- Un item de devis doit avoir une quantité > 0 et un prix >= 0
ALTER TABLE quote_items
  DROP CONSTRAINT IF EXISTS chk_quote_items_quantity_positive,
  DROP CONSTRAINT IF EXISTS chk_quote_items_price_non_negative;

ALTER TABLE quote_items
  ADD CONSTRAINT chk_quote_items_quantity_positive CHECK (quantity > 0),
  ADD CONSTRAINT chk_quote_items_price_non_negative CHECK (unit_price_fcfa >= 0);

-- ===================================================================
-- 5. VÉRIFICATION QUE RLS EST ACTIVÉ SUR TOUTES LES TABLES M008
-- ===================================================================

-- Note : ces commandes sont idempotentes — ALTER TABLE ... ENABLE ROW LEVEL SECURITY
-- ne fait rien si RLS est déjà activé.
ALTER TABLE booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE interventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE intervention_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE artisan_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE artisan_unavailability ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_amendments ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_declarations ENABLE ROW LEVEL SECURITY;

-- ===================================================================
-- 6. POLITIQUE RLS : quote_items (accès via la quote parente)
-- ===================================================================

-- Les items de devis sont lisibles par les participants à la réservation associée
DROP POLICY IF EXISTS quote_items_select_participant ON quote_items;
CREATE POLICY quote_items_select_participant ON quote_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM quotes q
      WHERE q.id = quote_items.quote_id
        AND (q.artisan_id = auth.uid() OR q.client_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS quote_items_insert_artisan ON quote_items;
CREATE POLICY quote_items_insert_artisan ON quote_items
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM quotes q
      WHERE q.id = quote_items.quote_id
        AND q.artisan_id = auth.uid()
        AND q.status = 'draft'
    )
  );

DROP POLICY IF EXISTS quote_items_update_artisan ON quote_items;
CREATE POLICY quote_items_update_artisan ON quote_items
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM quotes q
      WHERE q.id = quote_items.quote_id
        AND q.artisan_id = auth.uid()
        AND q.status = 'draft'
    )
  );

DROP POLICY IF EXISTS quote_items_delete_artisan ON quote_items;
CREATE POLICY quote_items_delete_artisan ON quote_items
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM quotes q
      WHERE q.id = quote_items.quote_id
        AND q.artisan_id = auth.uid()
        AND q.status = 'draft'
    )
  );

-- ===================================================================
-- 7. POLITIQUE RLS : booking_cancellations
-- ===================================================================

DROP POLICY IF EXISTS booking_cancellations_select ON booking_cancellations;
CREATE POLICY booking_cancellations_select ON booking_cancellations
  FOR SELECT
  USING (
    cancelled_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.id = booking_cancellations.booking_id
        AND (b.client_id = auth.uid() OR b.artisan_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS booking_cancellations_insert ON booking_cancellations;
CREATE POLICY booking_cancellations_insert ON booking_cancellations
  FOR INSERT
  WITH CHECK (
    cancelled_by = auth.uid()
  );

-- ===================================================================
-- COMMENTAIRE SÉCURITÉ
-- ===================================================================
-- - RLS PERMISSIVE confirmé sur toutes les tables M008
-- - Aucune désactivation de RLS
-- - Aucune clé service_role côté mobile
-- - Les photos d'intervention restent dans le bucket privé meetisan-docs
-- - Les paiements sont "déclarés", jamais "vérifiés" par MEETISAN
-- - L'audit log capture les confirmations de paiement
-- - Indexes ajoutés pour performance, non pour contournement de sécurité
