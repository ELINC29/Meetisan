-- Migration 020 — Architecture commerciale : plans, entitlements, abonnements
-- Mission 012 — MEETISAN Monétisation

-- ═══════════════════════════════════════════════════════════════════════════════
-- PLANS COMMERCIAUX
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS commercial_plans (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  description     TEXT,
  target_type     TEXT NOT NULL CHECK (target_type IN ('artisan', 'business')),
  price_monthly_xof  INTEGER NOT NULL DEFAULT 0 CHECK (price_monthly_xof >= 0),
  price_annual_xof   INTEGER CHECK (price_annual_xof IS NULL OR price_annual_xof >= 0),
  trial_days      INTEGER NOT NULL DEFAULT 0 CHECK (trial_days >= 0),
  is_free         BOOLEAN NOT NULL DEFAULT FALSE,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('active', 'deprecated', 'draft')),
  sort_order      INTEGER NOT NULL DEFAULT 0,
  features        JSONB NOT NULL DEFAULT '{}',
  quotas          JSONB NOT NULL DEFAULT '{}',
  conditions      TEXT,
  valid_from      TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_until     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS plan_features (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id         UUID NOT NULL REFERENCES commercial_plans(id) ON DELETE CASCADE,
  feature_code    TEXT NOT NULL,
  feature_label   TEXT NOT NULL,
  is_included     BOOLEAN NOT NULL DEFAULT TRUE,
  quota_value     INTEGER,
  quota_unit      TEXT,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  UNIQUE (plan_id, feature_code)
);

-- Seed des plans artisans
INSERT INTO commercial_plans (code, name, description, target_type, price_monthly_xof, price_annual_xof, trial_days, is_free, status, sort_order, features, quotas, valid_from)
VALUES
  ('artisan_starter',  'STARTER',  'Plan gratuit — démarrez sur MEETISAN',                 'artisan',  0,     NULL,  0,  TRUE,  'active', 1, '{"profile":true,"booking_receive":true,"reviews":true,"certification":true}',                             '{"photos":3,"services":5,"bookings_per_month":null}', now()),
  ('artisan_pro',      'PRO',      'Plan professionnel — développez votre activité',        'artisan',  5000,  50000, 7,  FALSE, 'active', 2, '{"profile":true,"booking_receive":true,"reviews":true,"certification":true,"analytics":true,"calendar":true,"crm_basic":true}', '{"photos":10,"services":20,"bookings_per_month":null}', now()),
  ('artisan_business', 'BUSINESS', 'Plan entreprise — gérez votre équipe',                  'artisan',  15000, 150000,7,  FALSE, 'active', 3, '{"profile":true,"booking_receive":true,"reviews":true,"certification":true,"analytics":true,"calendar":true,"crm_advanced":true,"team":true,"quotes_advanced":true,"exports":true}', '{"photos":30,"services":null,"bookings_per_month":null,"team_members":5}', now()),
  ('artisan_elite',    'ELITE',    'Plan élite — visibilité maximale et outils avancés',    'artisan',  25000, 250000,7,  FALSE, 'active', 4, '{"profile":true,"booking_receive":true,"reviews":true,"certification":true,"analytics":true,"calendar":true,"crm_advanced":true,"team":true,"quotes_advanced":true,"exports":true,"priority_support":true,"boosts_free":true,"api_access":true}', '{"photos":null,"services":null,"bookings_per_month":null,"team_members":null}', now()),
  -- Plans Business
  ('business_essential',  'Business Essential',  'Gestion d''équipe essentiels',             'business', 10000,  100000, 14, FALSE, 'active', 10, '{"org_management":true,"member_invites":true,"request_management":true}',                             '{"members":5,"sites":1,"equipments":20}', now()),
  ('business_pro',         'Business Pro',       'Gestion avancée multi-sites',              'business', 25000,  250000, 14, FALSE, 'active', 11, '{"org_management":true,"member_invites":true,"request_management":true,"budget_tracking":true,"reports":true}', '{"members":20,"sites":5,"equipments":100}', now()),
  ('business_corporate',   'Business Corporate', 'Solution d''entreprise complète',          'business', 50000,  500000, 14, FALSE, 'active', 12, '{"org_management":true,"member_invites":true,"request_management":true,"budget_tracking":true,"reports":true,"api_access":true,"white_label":false,"dedicated_support":true}', '{"members":null,"sites":null,"equipments":null}', now()),
  ('business_enterprise',  'Business Enterprise','Sur devis — solution personnalisée',       'business', 0,      NULL,   0,  FALSE, 'draft',  13, '{"org_management":true,"member_invites":true,"request_management":true,"budget_tracking":true,"reports":true,"api_access":true,"custom":true}', '{"members":null,"sites":null,"equipments":null}', now())
ON CONFLICT (code) DO NOTHING;

ALTER TABLE commercial_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plans_public_read" ON commercial_plans FOR SELECT USING (status = 'active');
CREATE POLICY "plans_admin_all"   ON commercial_plans USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plan_features_public_read" ON plan_features FOR SELECT USING (TRUE);

-- ═══════════════════════════════════════════════════════════════════════════════
-- ABONNEMENTS
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS subscriptions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  org_id                UUID REFERENCES organizations(id) ON DELETE SET NULL,
  plan_id               UUID NOT NULL REFERENCES commercial_plans(id),
  status                TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending','trialing','active','past_due','grace_period','expired','cancelled','suspended')),
  billing_period        TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_period IN ('monthly','annual')),
  current_period_start  TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_period_end    TIMESTAMPTZ NOT NULL,
  trial_start           TIMESTAMPTZ,
  trial_end             TIMESTAMPTZ,
  grace_period_end      TIMESTAMPTZ,
  cancelled_at          TIMESTAMPTZ,
  cancel_reason         TEXT,
  auto_renew            BOOLEAN NOT NULL DEFAULT TRUE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status   ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_period_end ON subscriptions(current_period_end);

CREATE TABLE IF NOT EXISTS subscription_history (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id   UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  from_status       TEXT,
  to_status         TEXT NOT NULL,
  from_plan_id      UUID REFERENCES commercial_plans(id),
  to_plan_id        UUID NOT NULL REFERENCES commercial_plans(id),
  changed_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  changed_by        UUID REFERENCES auth.users(id),
  reason            TEXT,
  metadata          JSONB NOT NULL DEFAULT '{}'
);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sub_owner_read"   ON subscriptions FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "sub_admin_all"    ON subscriptions USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

ALTER TABLE subscription_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sub_history_owner_read" ON subscription_history FOR SELECT USING (
  EXISTS (SELECT 1 FROM subscriptions s WHERE s.id = subscription_id AND s.user_id = auth.uid())
);
CREATE POLICY "sub_history_admin_all" ON subscription_history USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- COMMANDES
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  org_id          UUID REFERENCES organizations(id) ON DELETE SET NULL,
  order_type      TEXT NOT NULL CHECK (order_type IN ('subscription','boost','ad_campaign','one_time')),
  plan_id         UUID REFERENCES commercial_plans(id),
  billing_period  TEXT CHECK (billing_period IN ('monthly','annual')),
  reference       TEXT NOT NULL UNIQUE,
  amount_xof      INTEGER NOT NULL CHECK (amount_xof >= 0),
  discount_xof    INTEGER NOT NULL DEFAULT 0 CHECK (discount_xof >= 0),
  total_xof       INTEGER NOT NULL GENERATED ALWAYS AS (amount_xof - discount_xof) STORED,
  coupon_id       UUID,
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','confirmed','cancelled','refunded')),
  metadata        JSONB NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT total_non_negative CHECK ((amount_xof - discount_xof) >= 0)
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_reference ON orders(reference);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders_owner_read"  ON orders FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "orders_admin_all"   ON orders USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- PAIEMENTS
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS payments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  provider              TEXT NOT NULL CHECK (provider IN ('wave','orange_money','cinetpay','paydunya','manual','other')),
  method                TEXT CHECK (method IN ('mobile_money','card','manual_transfer','other')),
  provider_reference    TEXT,
  internal_reference    TEXT NOT NULL UNIQUE,
  amount_xof            INTEGER NOT NULL CHECK (amount_xof > 0),
  fee_xof               INTEGER NOT NULL DEFAULT 0 CHECK (fee_xof >= 0),
  net_xof               INTEGER NOT NULL GENERATED ALWAYS AS (amount_xof - fee_xof) STORED,
  currency              TEXT NOT NULL DEFAULT 'XOF',
  status                TEXT NOT NULL DEFAULT 'initiated'
                          CHECK (status IN ('initiated','pending','succeeded','failed','expired','cancelled','refunded','partially_refunded')),
  initiated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at          TIMESTAMPTZ,
  failed_at             TIMESTAMPTZ,
  expires_at            TIMESTAMPTZ,
  refunded_at           TIMESTAMPTZ,
  refund_amount_xof     INTEGER CHECK (refund_amount_xof IS NULL OR refund_amount_xof > 0),
  webhook_received_at   TIMESTAMPTZ,
  metadata              JSONB NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id    ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status      ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_provider_ref ON payments(provider_reference) WHERE provider_reference IS NOT NULL;

CREATE TABLE IF NOT EXISTS payment_attempts (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id        UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  attempt_number    INTEGER NOT NULL DEFAULT 1,
  status            TEXT NOT NULL,
  error_code        TEXT,
  error_message     TEXT,
  provider_response JSONB NOT NULL DEFAULT '{}',
  attempted_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payments_owner_read" ON payments FOR SELECT USING (
  EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "payments_admin_all" ON payments USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

ALTER TABLE payment_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "attempts_owner_read" ON payment_attempts FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM payments p
    JOIN orders o ON o.id = p.order_id
    WHERE p.id = payment_id AND o.user_id = auth.uid()
  )
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- PAIEMENTS MANUELS
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS manual_payments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  declared_by      UUID NOT NULL REFERENCES auth.users(id),
  reference        TEXT,
  amount_xof       INTEGER NOT NULL CHECK (amount_xof > 0),
  receipt_url      TEXT,
  status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','validated','rejected')),
  reviewed_by      UUID REFERENCES auth.users(id),
  reviewed_at      TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE manual_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "manual_payment_owner_read" ON manual_payments FOR SELECT
  USING (declared_by = auth.uid());
CREATE POLICY "manual_payment_owner_insert" ON manual_payments FOR INSERT
  WITH CHECK (declared_by = auth.uid());
CREATE POLICY "manual_payment_admin_all" ON manual_payments USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- REGISTRE FINANCIER (IMMUABLE)
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS financial_ledger (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_type        TEXT NOT NULL CHECK (entry_type IN (
    'subscription_revenue','boost_revenue','ad_revenue','business_revenue',
    'promotion_discount','refund','provider_fee','correction'
  )),
  direction         TEXT NOT NULL CHECK (direction IN ('credit','debit')),
  amount_xof        INTEGER NOT NULL CHECK (amount_xof > 0),
  reference_id      UUID,
  reference_table   TEXT,
  description       TEXT NOT NULL,
  idempotency_key   TEXT NOT NULL UNIQUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
  -- No updated_at: entries are immutable; corrections use new counter-entries
);

CREATE INDEX IF NOT EXISTS idx_ledger_type       ON financial_ledger(entry_type);
CREATE INDEX IF NOT EXISTS idx_ledger_created_at ON financial_ledger(created_at);

ALTER TABLE financial_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ledger_admin_read" ON financial_ledger FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);
-- No insert/update/delete for non-admin; writes go through SECURITY DEFINER functions

-- ═══════════════════════════════════════════════════════════════════════════════
-- FONCTIONS ENTITLEMENTS
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION get_active_subscription(p_user_id UUID)
RETURNS TABLE (
  subscription_id UUID,
  plan_id         UUID,
  plan_code       TEXT,
  plan_name       TEXT,
  status          TEXT,
  billing_period  TEXT,
  period_end      TIMESTAMPTZ,
  trial_end       TIMESTAMPTZ,
  features        JSONB,
  quotas          JSONB
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id,
    s.plan_id,
    p.code,
    p.name,
    s.status,
    s.billing_period,
    s.current_period_end,
    s.trial_end,
    p.features,
    p.quotas
  FROM subscriptions s
  JOIN commercial_plans p ON p.id = s.plan_id
  WHERE s.user_id = p_user_id
    AND s.status IN ('trialing','active','grace_period','past_due')
  ORDER BY s.created_at DESC
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION check_entitlement(p_user_id UUID, p_feature_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_features JSONB;
  v_has_access BOOLEAN := FALSE;
  v_reason TEXT;
BEGIN
  -- Check active subscription
  SELECT p.features INTO v_features
  FROM subscriptions s
  JOIN commercial_plans p ON p.id = s.plan_id
  WHERE s.user_id = p_user_id
    AND s.status IN ('trialing','active','grace_period','past_due')
  ORDER BY s.created_at DESC
  LIMIT 1;

  IF v_features IS NULL THEN
    -- Default to starter (free) plan features
    SELECT p.features INTO v_features
    FROM commercial_plans p
    WHERE p.code = 'artisan_starter' AND p.target_type = 'artisan'
    LIMIT 1;
    v_reason := 'no_subscription_using_free_tier';
  END IF;

  v_has_access := COALESCE((v_features ->> p_feature_code)::BOOLEAN, FALSE);

  RETURN jsonb_build_object(
    'has_access', v_has_access,
    'reason', v_reason,
    'quota_remaining', NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION record_ledger_entry(
  p_entry_type        TEXT,
  p_direction         TEXT,
  p_amount_xof        INTEGER,
  p_reference_id      UUID,
  p_reference_table   TEXT,
  p_description       TEXT,
  p_idempotency_key   TEXT
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO financial_ledger (entry_type, direction, amount_xof, reference_id, reference_table, description, idempotency_key)
  VALUES (p_entry_type, p_direction, p_amount_xof, p_reference_id, p_reference_table, p_description, p_idempotency_key)
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- ═══════════════════════════════════════════════════════════════════════════════
-- TRIGGERS updated_at
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION set_updated_at_billing()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['commercial_plans','subscriptions','orders','payments','manual_payments'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON %I', t);
    EXECUTE format('CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at_billing()', t);
  END LOOP;
END;
$$;

-- Générer une référence unique pour commandes
CREATE OR REPLACE FUNCTION generate_order_reference()
RETURNS TEXT LANGUAGE plpgsql AS $$
BEGIN
  RETURN 'ORD-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substring(gen_random_uuid()::text, 1, 8));
END;
$$;
