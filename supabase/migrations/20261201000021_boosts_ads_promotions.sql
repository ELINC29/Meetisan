-- Migration 021 — Boosts, publicité, promotions, partenariats
-- Mission 012 — MEETISAN Monétisation

-- ═══════════════════════════════════════════════════════════════════════════════
-- BOOSTS DE VISIBILITÉ
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS boost_offers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  description     TEXT NOT NULL,
  duration_hours  INTEGER NOT NULL CHECK (duration_hours > 0),
  price_xof       INTEGER NOT NULL CHECK (price_xof >= 0),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO boost_offers (code, name, description, duration_hours, price_xof, sort_order)
VALUES
  ('flash',   'Boost Flash',    'Visibilité prioritaire pendant 24 heures',       24,  500,  1),
  ('weekend', 'Boost Weekend',  'Visibilité prioritaire pendant le weekend (3j)',  72,  1000, 2),
  ('weekly',  'Boost Hebdo',    'Visibilité prioritaire pendant 7 jours',         168, 2000, 3),
  ('premium', 'Boost Premium',  'Visibilité prioritaire pendant 30 jours',        720, 5000, 4)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS artisan_boosts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id  UUID NOT NULL REFERENCES artisans(id) ON DELETE CASCADE,
  offer_id    UUID NOT NULL REFERENCES boost_offers(id),
  order_id    UUID NOT NULL REFERENCES orders(id),
  status      TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','active','expired','cancelled')),
  zone        TEXT,
  category    TEXT,
  starts_at   TIMESTAMPTZ,
  ends_at     TIMESTAMPTZ,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks      INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boost_no_overlap CHECK (starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at)
);

CREATE INDEX IF NOT EXISTS idx_boosts_artisan_id ON artisan_boosts(artisan_id);
CREATE INDEX IF NOT EXISTS idx_boosts_status     ON artisan_boosts(status);
CREATE INDEX IF NOT EXISTS idx_boosts_ends_at    ON artisan_boosts(ends_at) WHERE status = 'active';

ALTER TABLE boost_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "boost_offers_public_read" ON boost_offers FOR SELECT USING (is_active = TRUE);
CREATE POLICY "boost_offers_admin_all"   ON boost_offers USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

ALTER TABLE artisan_boosts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "boosts_owner_read" ON artisan_boosts FOR SELECT USING (
  EXISTS (SELECT 1 FROM artisans a WHERE a.id = artisan_id AND a.user_id = auth.uid())
);
CREATE POLICY "boosts_admin_all" ON artisan_boosts USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- PUBLICITÉ ET CAMPAGNES
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS advertisers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  contact_name    TEXT,
  contact_email   TEXT,
  contact_phone   TEXT,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ad_campaigns (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id   UUID NOT NULL REFERENCES advertisers(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  budget_xof      INTEGER NOT NULL CHECK (budget_xof > 0),
  spent_xof       INTEGER NOT NULL DEFAULT 0 CHECK (spent_xof >= 0),
  status          TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft','pending_review','active','paused','completed','rejected')),
  starts_at       TIMESTAMPTZ NOT NULL,
  ends_at         TIMESTAMPTZ NOT NULL,
  targeting       JSONB NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT campaign_dates_valid CHECK (starts_at < ends_at),
  CONSTRAINT campaign_budget_not_exceeded CHECK (spent_xof <= budget_xof)
);

CREATE TABLE IF NOT EXISTS ad_creatives (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES ad_campaigns(id) ON DELETE CASCADE,
  format      TEXT NOT NULL CHECK (format IN ('banner','card','sponsored_listing','interstitial')),
  title       TEXT,
  body        TEXT,
  image_url   TEXT,
  cta_label   TEXT,
  cta_url     TEXT,
  status      TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','pending_review','active','paused','completed','rejected')),
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks      INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE advertisers  ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_creatives ENABLE ROW LEVEL SECURITY;

CREATE POLICY "advertisers_admin_all" ON advertisers USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);
CREATE POLICY "campaigns_admin_all" ON ad_campaigns USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);
-- Creatives actives visibles par tous pour affichage
CREATE POLICY "creatives_active_public" ON ad_creatives FOR SELECT
  USING (status = 'active');
CREATE POLICY "creatives_admin_all" ON ad_creatives USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- PROMOTIONS ET COUPONS
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS coupons (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                    TEXT NOT NULL UNIQUE,
  discount_type           TEXT NOT NULL CHECK (discount_type IN ('fixed_xof','percentage')),
  discount_value          INTEGER NOT NULL CHECK (discount_value > 0),
  applicable_plan_ids     UUID[],
  valid_from              TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_until             TIMESTAMPTZ,
  max_uses                INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  max_uses_per_user       INTEGER NOT NULL DEFAULT 1 CHECK (max_uses_per_user > 0),
  current_uses            INTEGER NOT NULL DEFAULT 0 CHECK (current_uses >= 0),
  budget_xof              INTEGER CHECK (budget_xof IS NULL OR budget_xof > 0),
  conditions              TEXT,
  status                  TEXT NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active','expired','depleted')),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT coupon_uses_within_max CHECK (max_uses IS NULL OR current_uses <= max_uses),
  CONSTRAINT percentage_max_100 CHECK (discount_type <> 'percentage' OR discount_value <= 100)
);

CREATE TABLE IF NOT EXISTS coupon_usages (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id             UUID NOT NULL REFERENCES coupons(id) ON DELETE RESTRICT,
  user_id               UUID NOT NULL REFERENCES auth.users(id),
  order_id              UUID NOT NULL REFERENCES orders(id),
  discount_applied_xof  INTEGER NOT NULL CHECK (discount_applied_xof > 0),
  used_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (coupon_id, order_id),
  UNIQUE (coupon_id, user_id, order_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_code ON coupons(code);

ALTER TABLE coupons       ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_usages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "coupons_authenticated_read" ON coupons FOR SELECT
  TO authenticated USING (status = 'active');
CREATE POLICY "coupons_admin_all" ON coupons USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);
CREATE POLICY "coupon_usages_owner_read" ON coupon_usages FOR SELECT
  USING (user_id = auth.uid());
CREATE POLICY "coupon_usages_admin_all" ON coupon_usages USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

-- Fonction de validation de coupon (côté serveur)
CREATE OR REPLACE FUNCTION apply_coupon(
  p_coupon_code TEXT,
  p_user_id     UUID,
  p_plan_id     UUID,
  p_amount_xof  INTEGER
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_coupon   coupons%ROWTYPE;
  v_uses     INTEGER;
  v_discount INTEGER := 0;
BEGIN
  SELECT * INTO v_coupon FROM coupons WHERE code = upper(p_coupon_code) AND status = 'active';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'coupon_not_found');
  END IF;

  IF v_coupon.valid_until IS NOT NULL AND v_coupon.valid_until < now() THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'coupon_expired');
  END IF;

  IF v_coupon.max_uses IS NOT NULL AND v_coupon.current_uses >= v_coupon.max_uses THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'coupon_depleted');
  END IF;

  SELECT count(*) INTO v_uses FROM coupon_usages
  WHERE coupon_id = v_coupon.id AND user_id = p_user_id;

  IF v_uses >= v_coupon.max_uses_per_user THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'coupon_already_used');
  END IF;

  IF v_coupon.applicable_plan_ids IS NOT NULL AND NOT (p_plan_id = ANY(v_coupon.applicable_plan_ids)) THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'coupon_not_applicable');
  END IF;

  -- Calculate discount (never negative total)
  IF v_coupon.discount_type = 'fixed_xof' THEN
    v_discount := LEAST(v_coupon.discount_value, p_amount_xof);
  ELSE
    v_discount := LEAST((p_amount_xof * v_coupon.discount_value / 100)::INTEGER, p_amount_xof);
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'coupon_id', v_coupon.id,
    'discount_xof', v_discount,
    'final_amount_xof', p_amount_xof - v_discount
  );
END;
$$;

-- ═══════════════════════════════════════════════════════════════════════════════
-- PARTENARIATS COMMERCIAUX
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS partners (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  partner_type    TEXT NOT NULL CHECK (partner_type IN (
    'hardware_store','appliance_store','auto_parts','professional_brand',
    'training_center','maintenance_company','other'
  )),
  description     TEXT,
  website         TEXT,
  contact_email   TEXT,
  contact_phone   TEXT,
  logo_url        TEXT,
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','active','suspended','terminated')),
  conditions      TEXT,
  valid_from      TIMESTAMPTZ,
  valid_until     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS partner_offers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id      UUID NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  description     TEXT,
  coupon_code     TEXT,
  discount_text   TEXT,
  valid_from      TIMESTAMPTZ,
  valid_until     TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  impressions     INTEGER NOT NULL DEFAULT 0,
  clicks          INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE partners       ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "partners_active_public" ON partners FOR SELECT USING (status = 'active');
CREATE POLICY "partners_admin_all"     ON partners USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);
CREATE POLICY "partner_offers_active_public" ON partner_offers FOR SELECT
  USING (is_active = TRUE);
CREATE POLICY "partner_offers_admin_all" ON partner_offers USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND is_admin = TRUE)
);

-- Triggers updated_at
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['advertisers','ad_campaigns','ad_creatives','coupons','partners'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON %I', t);
    EXECUTE format('CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at_billing()', t);
  END LOOP;
END;
$$;
