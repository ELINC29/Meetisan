-- ============================================================
-- Migration 019 — Fidélisation : Points, Niveaux, Récompenses,
--                 Parrainage, Organisations (fondations Business)
-- Mission 011 — Fidélisation, rétention, maintenance préventive
-- ⚠️ NE PAS APPLIQUER EN PRODUCTION SANS AUTORISATION EXPLICITE
-- ⚠️ NE JAMAIS RÉINITIALISER LA BASE — migrations additives
-- ============================================================

-- ===================================================================
-- 1. TABLE loyalty_tiers (niveaux de fidélité)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.loyalty_tiers (
  id              SERIAL      PRIMARY KEY,
  code            TEXT        NOT NULL UNIQUE,
  label           TEXT        NOT NULL,
  min_points      INT         NOT NULL DEFAULT 0,   -- points cumulés (lifetime)
  max_points      INT,                              -- NULL = pas de plafond supérieur
  color           TEXT,
  icon            TEXT,
  sort_order      INT         NOT NULL DEFAULT 0,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.loyalty_tiers (code, label, min_points, max_points, color, sort_order) VALUES
  ('classic', 'Classic', 0,    499,  '#78716C', 1),
  ('silver',  'Silver',  500,  1499, '#94A3B8', 2),
  ('gold',    'Gold',    1500, 4999, '#D97706', 3),
  ('elite',   'Elite',   5000, NULL, '#7C3AED', 4)
ON CONFLICT (code) DO NOTHING;

-- ===================================================================
-- 2. TABLE loyalty_rules (règles d'attribution des points)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.loyalty_rules (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT        NOT NULL UNIQUE,
  label           TEXT        NOT NULL,
  points          INT         NOT NULL DEFAULT 0,
  event_type      TEXT        NOT NULL,
  conditions      JSONB       NOT NULL DEFAULT '{}',
  max_per_day     INT,
  max_per_month   INT,
  max_lifetime    INT,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  valid_from      DATE,
  valid_until     DATE,
  version         INT         NOT NULL DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.loyalty_rules (code, label, points, event_type, conditions) VALUES
  ('first_booking',     'Première intervention éligible', 100, 'booking_completed',   '{"is_first": true}'),
  ('next_booking',      'Intervention suivante',           50, 'booking_completed',   '{"is_first": false}'),
  ('referral_valid',    'Parrainage validé',              200, 'referral_completed',  '{}'),
  ('preventive_maint',  'Entretien préventif réalisé',     30, 'booking_completed',   '{"from_reminder": true}'),
  ('bonus_5',           'Bonus 5 interventions',          150, 'milestone_reached',   '{"count": 5}'),
  ('bonus_10',          'Bonus 10 interventions',         300, 'milestone_reached',   '{"count": 10}')
ON CONFLICT (code) DO NOTHING;

DROP TRIGGER IF EXISTS trg_loyalty_rules_updated_at ON public.loyalty_rules;
CREATE TRIGGER trg_loyalty_rules_updated_at
  BEFORE UPDATE ON public.loyalty_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 3. TABLE loyalty_accounts (comptes de fidélité)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.loyalty_accounts (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code   TEXT        NOT NULL UNIQUE DEFAULT UPPER(SUBSTRING(gen_random_uuid()::TEXT, 1, 8)),
  tier_code       TEXT        NOT NULL DEFAULT 'classic' REFERENCES public.loyalty_tiers(code),
  points_balance  INT         NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  points_pending  INT         NOT NULL DEFAULT 0 CHECK (points_pending >= 0),
  points_lifetime INT         NOT NULL DEFAULT 0,  -- cumulatif, sert au calcul du niveau
  points_spent    INT         NOT NULL DEFAULT 0,
  points_expired  INT         NOT NULL DEFAULT 0,
  referred_by_id  UUID        REFERENCES public.loyalty_accounts(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_accounts_user_id      ON public.loyalty_accounts (user_id);
CREATE INDEX IF NOT EXISTS idx_loyalty_accounts_referral_code ON public.loyalty_accounts (referral_code);
CREATE INDEX IF NOT EXISTS idx_loyalty_accounts_tier         ON public.loyalty_accounts (tier_code);

DROP TRIGGER IF EXISTS trg_loyalty_accounts_updated_at ON public.loyalty_accounts;
CREATE TRIGGER trg_loyalty_accounts_updated_at
  BEFORE UPDATE ON public.loyalty_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 4. TABLE loyalty_transactions (registre transactionnel)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.loyalty_transactions (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID        NOT NULL REFERENCES public.loyalty_accounts(id) ON DELETE CASCADE,
  rule_id         UUID        REFERENCES public.loyalty_rules(id) ON DELETE SET NULL,
  transaction_type TEXT       NOT NULL
                              CHECK (transaction_type IN (
                                'earn','spend','expire','cancel','adjust','bonus'
                              )),
  points          INT         NOT NULL,              -- positif = gain, négatif = dépense/annulation
  balance_after   INT         NOT NULL,
  event_type      TEXT,
  reference_id    UUID,                              -- booking_id, referral_id, etc.
  reference_table TEXT,
  description     TEXT,
  idempotency_key TEXT        UNIQUE,                -- prévention double attribution
  status          TEXT        NOT NULL DEFAULT 'confirmed'
                              CHECK (status IN ('pending','confirmed','cancelled')),
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT loyalty_tx_points_nonzero CHECK (points <> 0)
);

CREATE INDEX IF NOT EXISTS idx_loyalty_tx_account_id  ON public.loyalty_transactions (account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_ref_id      ON public.loyalty_transactions (reference_id) WHERE reference_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_idempotency ON public.loyalty_transactions (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_expires     ON public.loyalty_transactions (expires_at) WHERE expires_at IS NOT NULL AND status = 'confirmed';

-- ===================================================================
-- 5. TABLE referrals (programme de parrainage)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.referrals (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id     UUID        NOT NULL REFERENCES public.loyalty_accounts(id) ON DELETE CASCADE,
  referred_user_id UUID       NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code   TEXT        NOT NULL,
  status          TEXT        NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending','qualified','rewarded','expired','fraud')),
  qualified_at    TIMESTAMPTZ,                       -- première intervention éligible terminée
  rewarded_at     TIMESTAMPTZ,
  reward_tx_id    UUID        REFERENCES public.loyalty_transactions(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT referrals_no_self_referral CHECK (
    referrer_id <> (
      SELECT id FROM public.loyalty_accounts WHERE user_id = referred_user_id
    )
  ),
  CONSTRAINT referrals_unique_per_user UNIQUE (referred_user_id)  -- un utilisateur ne peut être parrainé qu'une fois
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id  ON public.referrals (referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_status       ON public.referrals (status);

-- ===================================================================
-- 6. TABLE loyalty_rewards (catalogue de récompenses)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.loyalty_rewards (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT        NOT NULL UNIQUE,
  title           TEXT        NOT NULL,
  description     TEXT,
  reward_type     TEXT        NOT NULL DEFAULT 'discount'
                              CHECK (reward_type IN ('discount','coupon','advantage','promo','other')),
  cost_points     INT         NOT NULL CHECK (cost_points > 0),
  value_xof       NUMERIC(10,2),                     -- valeur indicative en XOF (non financier)
  conditions      TEXT,
  min_tier        TEXT        REFERENCES public.loyalty_tiers(code),
  stock           INT,                               -- NULL = illimité
  stock_reserved  INT         NOT NULL DEFAULT 0,
  valid_from      DATE,
  valid_until     DATE,
  is_active       BOOLEAN     NOT NULL DEFAULT FALSE, -- désactivé jusqu'à M012
  is_financial    BOOLEAN     NOT NULL DEFAULT FALSE, -- récompenses financières désactivées jusqu'à M012
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_loyalty_rewards_updated_at ON public.loyalty_rewards;
CREATE TRIGGER trg_loyalty_rewards_updated_at
  BEFORE UPDATE ON public.loyalty_rewards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 7. TABLE reward_redemptions (utilisation des récompenses)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID        NOT NULL REFERENCES public.loyalty_accounts(id) ON DELETE CASCADE,
  reward_id       UUID        NOT NULL REFERENCES public.loyalty_rewards(id)  ON DELETE RESTRICT,
  tx_id           UUID        REFERENCES public.loyalty_transactions(id) ON DELETE SET NULL,
  status          TEXT        NOT NULL DEFAULT 'reserved'
                              CHECK (status IN ('reserved','used','expired','cancelled')),
  reserved_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at         TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ,
  code_used       TEXT        UNIQUE,                -- code usage généré à la réservation
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_redemptions_account_id ON public.reward_redemptions (account_id);
CREATE INDEX IF NOT EXISTS idx_redemptions_code_used  ON public.reward_redemptions (code_used) WHERE code_used IS NOT NULL;

-- ===================================================================
-- 8. TABLE organizations (fondations MEETISAN Business)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.organizations (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT        NOT NULL,
  org_type        TEXT        NOT NULL DEFAULT 'company'
                              CHECK (org_type IN (
                                'company','property_manager','residence',
                                'restaurant','hotel','school','fleet','other'
                              )),
  siret           TEXT,
  address         TEXT,
  city            TEXT,
  phone           TEXT,
  email           TEXT,
  website         TEXT,
  owner_id        UUID        NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_organizations_owner_id ON public.organizations (owner_id);

DROP TRIGGER IF EXISTS trg_organizations_updated_at ON public.organizations;
CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===================================================================
-- 9. TABLE org_members (membres d'une organisation)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.org_members (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          UUID        NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role            TEXT        NOT NULL DEFAULT 'member'
                              CHECK (role IN ('owner','admin','manager','member')),
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT org_members_unique UNIQUE (org_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON public.org_members (user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org_id  ON public.org_members (org_id);

-- ===================================================================
-- 10. TABLE retention_events (analytics de rétention)
-- ===================================================================
CREATE TABLE IF NOT EXISTS public.retention_events (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type      TEXT        NOT NULL,
  event_date      DATE        NOT NULL DEFAULT CURRENT_DATE,
  reference_id    UUID,
  reference_table TEXT,
  metadata        JSONB       NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_retention_events_user_id    ON public.retention_events (user_id, event_date);
CREATE INDEX IF NOT EXISTS idx_retention_events_event_type ON public.retention_events (event_type, event_date);

-- ===================================================================
-- 11. RLS — loyalty_accounts
-- ===================================================================
ALTER TABLE public.loyalty_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "loyalty_accounts_select_own"  ON public.loyalty_accounts;
DROP POLICY IF EXISTS "loyalty_accounts_insert_own"  ON public.loyalty_accounts;

-- Le solde est géré uniquement par SECURITY DEFINER — pas d'UPDATE direct
CREATE POLICY "loyalty_accounts_select_own" ON public.loyalty_accounts
  FOR SELECT USING (user_id = auth.uid());

-- Création via RPC uniquement
CREATE POLICY "loyalty_accounts_insert_own" ON public.loyalty_accounts
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- ===================================================================
-- 12. RLS — loyalty_transactions (lecture seule pour le client)
-- ===================================================================
ALTER TABLE public.loyalty_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "loyalty_tx_select_own" ON public.loyalty_transactions;
CREATE POLICY "loyalty_tx_select_own" ON public.loyalty_transactions
  FOR SELECT USING (
    account_id IN (SELECT id FROM public.loyalty_accounts WHERE user_id = auth.uid())
  );
-- Pas d'INSERT/UPDATE direct — via SECURITY DEFINER uniquement

-- ===================================================================
-- 13. RLS — referrals
-- ===================================================================
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "referrals_select_own" ON public.referrals;
CREATE POLICY "referrals_select_own" ON public.referrals
  FOR SELECT USING (
    referrer_id IN (SELECT id FROM public.loyalty_accounts WHERE user_id = auth.uid())
    OR referred_user_id = auth.uid()
  );

-- ===================================================================
-- 14. RLS — loyalty_rewards (catalogue public pour les inscrits)
-- ===================================================================
ALTER TABLE public.loyalty_rewards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "loyalty_rewards_select_active" ON public.loyalty_rewards;
CREATE POLICY "loyalty_rewards_select_active" ON public.loyalty_rewards
  FOR SELECT USING (is_active = TRUE AND is_financial = FALSE);

-- ===================================================================
-- 15. RLS — reward_redemptions
-- ===================================================================
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "redemptions_select_own" ON public.reward_redemptions;
CREATE POLICY "redemptions_select_own" ON public.reward_redemptions
  FOR SELECT USING (
    account_id IN (SELECT id FROM public.loyalty_accounts WHERE user_id = auth.uid())
  );

-- ===================================================================
-- 16. RLS — organizations
-- ===================================================================
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "orgs_select_member"  ON public.organizations;
DROP POLICY IF EXISTS "orgs_insert_own"     ON public.organizations;
DROP POLICY IF EXISTS "orgs_update_owner"   ON public.organizations;

CREATE POLICY "orgs_select_member" ON public.organizations
  FOR SELECT USING (
    owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.org_members m
      WHERE m.org_id = id AND m.user_id = auth.uid() AND m.is_active = TRUE
    )
  );

CREATE POLICY "orgs_insert_own" ON public.organizations
  FOR INSERT WITH CHECK (owner_id = auth.uid());

CREATE POLICY "orgs_update_owner" ON public.organizations
  FOR UPDATE USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- ===================================================================
-- 17. RLS — org_members
-- ===================================================================
ALTER TABLE public.org_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org_members_select" ON public.org_members;
CREATE POLICY "org_members_select" ON public.org_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = org_id AND o.owner_id = auth.uid()
    )
  );

-- ===================================================================
-- 18. RLS — loyalty_tiers, loyalty_rules (lecture publique)
-- ===================================================================
ALTER TABLE public.loyalty_tiers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "loyalty_tiers_select" ON public.loyalty_tiers;
CREATE POLICY "loyalty_tiers_select" ON public.loyalty_tiers FOR SELECT USING (is_active = TRUE);

ALTER TABLE public.loyalty_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "loyalty_rules_select" ON public.loyalty_rules;
CREATE POLICY "loyalty_rules_select" ON public.loyalty_rules FOR SELECT USING (is_active = TRUE);

-- ===================================================================
-- 19. FONCTION ensure_loyalty_account()
-- Crée un compte de fidélité si inexistant pour l'utilisateur courant.
-- Idempotente.
-- ===================================================================
CREATE OR REPLACE FUNCTION public.ensure_loyalty_account()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_uid     UUID;
  v_account public.loyalty_accounts%ROWTYPE;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'unauthenticated');
  END IF;

  SELECT * INTO v_account FROM public.loyalty_accounts WHERE user_id = v_uid;
  IF FOUND THEN
    RETURN jsonb_build_object('success', true, 'created', false, 'account', row_to_json(v_account));
  END IF;

  INSERT INTO public.loyalty_accounts (user_id)
  VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING
  RETURNING * INTO v_account;

  RETURN jsonb_build_object('success', true, 'created', true, 'account', row_to_json(v_account));
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_loyalty_account() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.ensure_loyalty_account() TO authenticated;

-- ===================================================================
-- 20. FONCTION award_loyalty_points(p_idempotency_key, p_rule_code,
--                                   p_reference_id, p_reference_table)
-- Attribution de points idempotente et transactionnelle.
-- Protège contre la double attribution via idempotency_key.
-- ===================================================================
CREATE OR REPLACE FUNCTION public.award_loyalty_points(
  p_idempotency_key TEXT,
  p_rule_code       TEXT,
  p_reference_id    UUID    DEFAULT NULL,
  p_reference_table TEXT    DEFAULT NULL,
  p_target_user_id  UUID    DEFAULT NULL   -- NULL = auth.uid()
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_uid        UUID;
  v_account    public.loyalty_accounts%ROWTYPE;
  v_rule       public.loyalty_rules%ROWTYPE;
  v_new_balance INT;
  v_new_lifetime INT;
  v_new_tier   TEXT;
  v_tx_id      UUID;
BEGIN
  v_uid := COALESCE(p_target_user_id, auth.uid());
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'unauthenticated');
  END IF;

  -- Idempotence : si la clé existe déjà, retourner OK sans créer
  IF p_idempotency_key IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.loyalty_transactions
      WHERE idempotency_key = p_idempotency_key AND status = 'confirmed'
    ) THEN
      RETURN jsonb_build_object('success', true, 'idempotent', true);
    END IF;
  END IF;

  -- Règle d'attribution
  SELECT * INTO v_rule FROM public.loyalty_rules
  WHERE code = p_rule_code AND is_active = TRUE
    AND (valid_from IS NULL OR valid_from <= CURRENT_DATE)
    AND (valid_until IS NULL OR valid_until >= CURRENT_DATE);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'rule_not_found');
  END IF;

  -- Compte de fidélité (créer si absent)
  INSERT INTO public.loyalty_accounts (user_id)
  VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_account FROM public.loyalty_accounts WHERE user_id = v_uid;

  v_new_balance  := v_account.points_balance  + v_rule.points;
  v_new_lifetime := v_account.points_lifetime + v_rule.points;

  -- Calculer le nouveau niveau
  SELECT code INTO v_new_tier
    FROM public.loyalty_tiers
   WHERE min_points <= v_new_lifetime
     AND (max_points IS NULL OR max_points >= v_new_lifetime)
     AND is_active = TRUE
   ORDER BY min_points DESC
   LIMIT 1;

  v_new_tier := COALESCE(v_new_tier, 'classic');

  -- Mettre à jour le compte
  UPDATE public.loyalty_accounts
  SET points_balance  = v_new_balance,
      points_lifetime = v_new_lifetime,
      tier_code       = v_new_tier
  WHERE user_id = v_uid;

  -- Enregistrer la transaction
  INSERT INTO public.loyalty_transactions (
    account_id, rule_id, transaction_type, points, balance_after,
    event_type, reference_id, reference_table, description, idempotency_key
  )
  VALUES (
    v_account.id, v_rule.id, 'earn', v_rule.points, v_new_balance,
    v_rule.event_type, p_reference_id, p_reference_table,
    v_rule.label, p_idempotency_key
  )
  RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'success',      true,
    'points_earned', v_rule.points,
    'new_balance',  v_new_balance,
    'new_tier',     v_new_tier,
    'tier_changed', v_new_tier <> v_account.tier_code,
    'tx_id',        v_tx_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.award_loyalty_points(TEXT, TEXT, UUID, TEXT, UUID) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.award_loyalty_points(TEXT, TEXT, UUID, TEXT, UUID) TO service_role;

-- ===================================================================
-- 21. FONCTION get_loyalty_dashboard()
-- Retourne l'état complet du compte de fidélité pour le client.
-- ===================================================================
CREATE OR REPLACE FUNCTION public.get_loyalty_dashboard()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_uid     UUID;
  v_account public.loyalty_accounts%ROWTYPE;
  v_tier    public.loyalty_tiers%ROWTYPE;
  v_next    public.loyalty_tiers%ROWTYPE;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'unauthenticated');
  END IF;

  SELECT * INTO v_account FROM public.loyalty_accounts WHERE user_id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', true, 'has_account', false);
  END IF;

  SELECT * INTO v_tier FROM public.loyalty_tiers WHERE code = v_account.tier_code;

  -- Niveau suivant
  SELECT * INTO v_next FROM public.loyalty_tiers
  WHERE min_points > v_account.points_lifetime AND is_active = TRUE
  ORDER BY min_points ASC LIMIT 1;

  RETURN jsonb_build_object(
    'success',           true,
    'has_account',       true,
    'referral_code',     v_account.referral_code,
    'points_balance',    v_account.points_balance,
    'points_pending',    v_account.points_pending,
    'points_lifetime',   v_account.points_lifetime,
    'tier',              row_to_json(v_tier),
    'next_tier',         CASE WHEN v_next.code IS NOT NULL THEN row_to_json(v_next) ELSE NULL END,
    'points_to_next',    CASE WHEN v_next.code IS NOT NULL THEN (v_next.min_points - v_account.points_lifetime) ELSE 0 END,
    'recent_transactions', (
      SELECT jsonb_agg(t ORDER BY t.created_at DESC)
      FROM (
        SELECT id, transaction_type, points, balance_after, description, created_at
        FROM public.loyalty_transactions
        WHERE account_id = v_account.id AND status = 'confirmed'
        ORDER BY created_at DESC
        LIMIT 10
      ) t
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_loyalty_dashboard() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.get_loyalty_dashboard() TO authenticated;

-- ===================================================================
-- 22. FONCTION apply_referral_code(p_code TEXT)
-- Enregistre le parrainage lors de l'inscription du filleul.
-- Pas de récompense immédiate — validation après 1ère intervention.
-- ===================================================================
CREATE OR REPLACE FUNCTION public.apply_referral_code(p_code TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_uid        UUID;
  v_referrer   public.loyalty_accounts%ROWTYPE;
  v_own        public.loyalty_accounts%ROWTYPE;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'reason', 'unauthenticated');
  END IF;

  -- Vérifier que le filleul a un compte
  SELECT * INTO v_own FROM public.loyalty_accounts WHERE user_id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'no_loyalty_account');
  END IF;

  -- Trouver le parrain
  SELECT * INTO v_referrer FROM public.loyalty_accounts WHERE referral_code = UPPER(TRIM(p_code));
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'reason', 'invalid_code');
  END IF;

  -- Anti-auto-parrainage
  IF v_referrer.user_id = v_uid THEN
    RETURN jsonb_build_object('success', false, 'reason', 'self_referral');
  END IF;

  -- Un utilisateur ne peut être parrainé qu'une fois
  IF EXISTS (SELECT 1 FROM public.referrals WHERE referred_user_id = v_uid) THEN
    RETURN jsonb_build_object('success', false, 'reason', 'already_referred');
  END IF;

  INSERT INTO public.referrals (referrer_id, referred_user_id, referral_code)
  VALUES (v_referrer.id, v_uid, UPPER(TRIM(p_code)));

  RETURN jsonb_build_object('success', true, 'referral_registered', true);
END;
$$;

REVOKE ALL ON FUNCTION public.apply_referral_code(TEXT) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.apply_referral_code(TEXT) TO authenticated;

-- ===================================================================
-- RÉSUMÉ
-- ===================================================================
-- TABLE loyalty_tiers         — niveaux Classic/Silver/Gold/Elite
-- TABLE loyalty_rules         — règles d'attribution configurables
-- TABLE loyalty_accounts      — comptes de fidélité (1 par user)
-- TABLE loyalty_transactions  — registre transactionnel (idempotent)
-- TABLE referrals             — programme de parrainage (anti-fraude)
-- TABLE loyalty_rewards       — catalogue récompenses (désactivé jusqu'à M012)
-- TABLE reward_redemptions    — utilisations récompenses
-- TABLE organizations         — fondations MEETISAN Business
-- TABLE org_members           — membres organisations
-- TABLE retention_events      — analytics de rétention
-- FUNCTION ensure_loyalty_account()          — création compte idempotente
-- FUNCTION award_loyalty_points(...)         — attribution idempotente
-- FUNCTION get_loyalty_dashboard()           — dashboard client
-- FUNCTION apply_referral_code(text)         — parrainage sécurisé
-- ===================================================================
