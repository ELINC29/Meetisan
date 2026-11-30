-- Migration 003 — Tables d'administration MEETISAN ADMIN CENTER
-- Mission 006 — Administration, certification, modération et gouvernance
-- IMPORTANT : Ne jamais appliquer sans autorisation explicite sur la production.

-- ============================================================
-- 1. Extension des tables existantes
-- ============================================================

-- Profils clients : suspension
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;

-- Artisans : suspension + note de correction + statut révoqué
ALTER TABLE artisans
  ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS correction_note TEXT;

-- Mise à jour du type enum verification_status pour ajouter 'revoked'
DO $$
BEGIN
  ALTER TYPE verification_status ADD VALUE IF NOT EXISTS 'revoked';
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN others THEN NULL;
END $$;

-- Catégories : ordre d'affichage + statut actif
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- ============================================================
-- 2. Table admin_roles
-- ============================================================

CREATE TABLE IF NOT EXISTS admin_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL CHECK (role IN (
    'super_admin', 'admin_ops', 'cert_agent', 'mod_agent',
    'support_agent', 'finance_manager', 'analyst'
  )),
  permissions TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id),
  UNIQUE(email)
);

ALTER TABLE admin_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_roles_read_own" ON admin_roles;
CREATE POLICY "admin_roles_read_own"
  ON admin_roles FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "admin_roles_read_all_for_active_admins" ON admin_roles;
CREATE POLICY "admin_roles_read_all_for_active_admins"
  ON admin_roles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid()
        AND ar.is_active = TRUE
        AND ar.role IN ('super_admin', 'admin_ops')
    )
  );

DROP POLICY IF EXISTS "admin_roles_manage_by_super_admin" ON admin_roles;
CREATE POLICY "admin_roles_manage_by_super_admin"
  ON admin_roles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid()
        AND ar.is_active = TRUE
        AND ar.role = 'super_admin'
    )
  );

-- ============================================================
-- 3. Table reports (signalements)
-- ============================================================

CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reported_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN (
    'fake_profile', 'scam', 'inappropriate_behavior', 'poor_quality_work',
    'no_show', 'payment_dispute', 'harassment', 'other'
  )),
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved', 'dismissed')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  assigned_to UUID REFERENCES admin_roles(id),
  decision TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reports_insert_authenticated" ON reports;
CREATE POLICY "reports_insert_authenticated"
  ON reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "reports_read_own" ON reports;
CREATE POLICY "reports_read_own"
  ON reports FOR SELECT
  USING (auth.uid() = reporter_id OR auth.uid() = reported_user_id);

DROP POLICY IF EXISTS "reports_manage_by_admins" ON reports;
CREATE POLICY "reports_manage_by_admins"
  ON reports FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

-- ============================================================
-- 4. Table disputes (litiges)
-- ============================================================

CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  client_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  artisan_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved', 'closed')),
  resolution TEXT,
  assigned_to UUID REFERENCES admin_roles(id),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE disputes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "disputes_insert_authenticated" ON disputes;
CREATE POLICY "disputes_insert_authenticated"
  ON disputes FOR INSERT
  WITH CHECK (auth.uid() = client_id OR auth.uid() = artisan_id);

DROP POLICY IF EXISTS "disputes_read_parties" ON disputes;
CREATE POLICY "disputes_read_parties"
  ON disputes FOR SELECT
  USING (auth.uid() = client_id OR auth.uid() = artisan_id);

DROP POLICY IF EXISTS "disputes_manage_by_admins" ON disputes;
CREATE POLICY "disputes_manage_by_admins"
  ON disputes FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

-- ============================================================
-- 5. Tables support_tickets et ticket_messages
-- ============================================================

CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN (
    'general', 'billing', 'technical', 'account', 'certification', 'other'
  )),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  assigned_to UUID REFERENCES admin_roles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('user', 'admin')),
  content TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tickets_read_own" ON support_tickets;
CREATE POLICY "tickets_read_own"
  ON support_tickets FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "tickets_insert_authenticated" ON support_tickets;
CREATE POLICY "tickets_insert_authenticated"
  ON support_tickets FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "tickets_manage_by_admins" ON support_tickets;
CREATE POLICY "tickets_manage_by_admins"
  ON support_tickets FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "ticket_messages_read_non_internal" ON ticket_messages;
CREATE POLICY "ticket_messages_read_non_internal"
  ON ticket_messages FOR SELECT
  USING (
    is_internal = FALSE AND
    EXISTS (
      SELECT 1 FROM support_tickets st
      WHERE st.id = ticket_id AND st.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "ticket_messages_insert_own" ON ticket_messages;
CREATE POLICY "ticket_messages_insert_own"
  ON ticket_messages FOR INSERT
  -- Utilisateurs ne peuvent insérer que leurs propres messages non-internes
  WITH CHECK (auth.uid() = sender_id AND is_internal = FALSE);

DROP POLICY IF EXISTS "ticket_messages_manage_by_admins" ON ticket_messages;
CREATE POLICY "ticket_messages_manage_by_admins"
  ON ticket_messages FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

-- ============================================================
-- 6. Table audit_log
-- ============================================================

CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admin_roles(id) ON DELETE SET NULL,
  admin_email TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  reason TEXT,
  result TEXT NOT NULL DEFAULT 'success' CHECK (result IN ('success', 'failure')),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_log_insert_by_admins" ON audit_log;
CREATE POLICY "audit_log_insert_by_admins"
  ON audit_log FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "audit_log_read_by_admins" ON audit_log;
CREATE POLICY "audit_log_read_by_admins"
  ON audit_log FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

-- ============================================================
-- 7. Table admin_notifications
-- ============================================================

CREATE TABLE IF NOT EXISTS admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES admin_roles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'new_certification', 'dossier_corrected', 'new_report', 'new_dispute',
    'new_ticket', 'sensitive_action', 'security_event'
  )),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_read_own" ON admin_notifications;
CREATE POLICY "notifications_read_own"
  ON admin_notifications FOR SELECT
  USING (
    admin_id IS NULL OR
    admin_id IN (
      SELECT id FROM admin_roles WHERE user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "notifications_update_own" ON admin_notifications;
CREATE POLICY "notifications_update_own"
  ON admin_notifications FOR UPDATE
  USING (
    admin_id IN (
      SELECT id FROM admin_roles WHERE user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "notifications_insert_by_admins" ON admin_notifications;
CREATE POLICY "notifications_insert_by_admins"
  ON admin_notifications FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

-- ============================================================
-- 8. Index de performance
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_audit_log_admin_id ON audit_log(admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_disputes_status ON disputes(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_admin_id ON admin_notifications(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_is_read ON admin_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_profiles_is_suspended ON profiles(is_suspended);
CREATE INDEX IF NOT EXISTS idx_artisans_verification_status ON artisans(verification_status);
CREATE INDEX IF NOT EXISTS idx_artisans_is_verified ON artisans(is_verified);

-- ============================================================
-- 9. Triggers de mise à jour automatique updated_at
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER update_admin_roles_updated_at
  BEFORE UPDATE ON admin_roles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_reports_updated_at
  BEFORE UPDATE ON reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_disputes_updated_at
  BEFORE UPDATE ON disputes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_support_tickets_updated_at
  BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
