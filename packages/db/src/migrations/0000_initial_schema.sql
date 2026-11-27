-- =============================================================================
-- Migration: 0000_initial_schema.sql
-- Description: Initial DDL schema for Ruang Tumbuh (matches BACKEND v1.0 Section 3.2)
-- =============================================================================

-- ===== Enum Types =====
DO $$ BEGIN
  CREATE TYPE event_status AS ENUM ('DRAFT', 'PUBLISHED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE event_category AS ENUM ('SEMINAR', 'WORKSHOP', 'KEPANITIAAN', 'LAINNYA');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE registration_status AS ENUM ('PENDING', 'REGISTERED', 'REJECTED', 'ATTENDED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'NEED_MORE_DOCS');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE token_account_type AS ENUM ('STUDENT', 'ORGANIZER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ===== Helper Functions =====
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ===== 1. Students Table =====
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  nim VARCHAR(50),
  email_verified_at TIMESTAMPTZ,
  password_changed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_students_email ON students (lower(email));
CREATE INDEX IF NOT EXISTS idx_students_created_at ON students (created_at);

-- ===== 2. Admins Table =====
CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  password_changed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_admins_email ON admins (lower(email));

-- ===== 3. Organizations Table =====
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'PENDING',
  email_verified_at TIMESTAMPTZ,
  password_changed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_organizations_email ON organizations (lower(email));
CREATE INDEX IF NOT EXISTS idx_organizations_status ON organizations (verification_status);
CREATE INDEX IF NOT EXISTS idx_organizations_created_at ON organizations (created_at);

-- ===== 4. Organization Verifications Table =====
CREATE TABLE IF NOT EXISTS organization_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  status verification_status NOT NULL DEFAULT 'PENDING',
  notes TEXT,
  reviewed_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_orgver_reviewed CHECK (status = 'PENDING' OR reviewed_at IS NOT NULL),
  CONSTRAINT chk_orgver_notes CHECK (status NOT IN ('REJECTED', 'NEED_MORE_DOCS') OR (notes IS NOT NULL AND length(btrim(notes)) > 0))
);
CREATE INDEX IF NOT EXISTS idx_orgver_org ON organization_verifications (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orgver_queue ON organization_verifications (status, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS uq_orgver_one_pending ON organization_verifications (organization_id) WHERE status = 'PENDING';

-- ===== 5. Organization Verification Documents Table =====
CREATE TABLE IF NOT EXISTS organization_verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id UUID NOT NULL REFERENCES organization_verifications(id) ON DELETE RESTRICT,
  document_key VARCHAR(512) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_orgverdoc_key UNIQUE (document_key)
);
CREATE INDEX IF NOT EXISTS idx_orgverdoc_verification ON organization_verification_documents (verification_id);

-- ===== 6. Events Table =====
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  title VARCHAR(255) NOT NULL,
  category event_category,
  location VARCHAR(255),
  description TEXT,
  poster_key VARCHAR(512),
  event_date TIMESTAMPTZ,
  registration_deadline TIMESTAMPTZ,
  max_quota INTEGER,
  current_registered INTEGER NOT NULL DEFAULT 0,
  requires_selection BOOLEAN NOT NULL DEFAULT false,
  dynamic_form_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  status event_status NOT NULL DEFAULT 'DRAFT',
  published_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT chk_max_quota CHECK (max_quota IS NULL OR (max_quota > 0 AND max_quota <= 100000)),
  CONSTRAINT chk_quota CHECK (current_registered >= 0 AND (max_quota IS NULL OR current_registered <= max_quota)),
  CONSTRAINT chk_dates CHECK (event_date IS NULL OR registration_deadline IS NULL OR registration_deadline <= event_date),
  CONSTRAINT chk_complete CHECK (status = 'DRAFT' OR (category IS NOT NULL AND location IS NOT NULL AND description IS NOT NULL AND event_date IS NOT NULL AND registration_deadline IS NOT NULL AND max_quota IS NOT NULL)),
  CONSTRAINT chk_published_at CHECK ((status = 'DRAFT') = (published_at IS NULL)),
  CONSTRAINT chk_cancel CHECK (status <> 'CANCELLED' OR (cancellation_reason IS NOT NULL AND cancelled_at IS NOT NULL)),
  CONSTRAINT chk_draft_delete CHECK (deleted_at IS NULL OR status = 'DRAFT'),
  CONSTRAINT chk_form_array CHECK (jsonb_typeof(dynamic_form_schema) = 'array' AND jsonb_array_length(dynamic_form_schema) <= 10)
);
CREATE INDEX IF NOT EXISTS idx_events_catalog ON events (published_at DESC, id DESC) WHERE status = 'PUBLISHED' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_deadline ON events (status, registration_deadline);
CREATE INDEX IF NOT EXISTS idx_events_organizer ON events (organizer_id, updated_at DESC) WHERE deleted_at IS NULL;

-- Trigger: selection locked after publish
CREATE OR REPLACE FUNCTION events_lock_selection() RETURNS trigger AS $$
BEGIN
  IF OLD.status <> 'DRAFT' AND NEW.requires_selection IS DISTINCT FROM OLD.requires_selection THEN
    RAISE EXCEPTION 'requires_selection is locked after publish' USING ERRCODE = 'check_violation', CONSTRAINT = 'trg_events_lock_selection';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_events_lock_selection ON events;
CREATE TRIGGER trg_events_lock_selection BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION events_lock_selection();

-- ===== 7. Event Registrations Table =====
CREATE TABLE IF NOT EXISTS event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  dynamic_form_responses JSONB NOT NULL DEFAULT '{}'::jsonb,
  status registration_status NOT NULL DEFAULT 'REGISTERED',
  registration_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at TIMESTAMPTZ,
  decision_note TEXT,
  decided_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_registration UNIQUE (event_id, student_id),
  CONSTRAINT chk_reg_cancelled CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL)),
  CONSTRAINT chk_reg_rejected CHECK (status <> 'REJECTED' OR decided_at IS NOT NULL),
  CONSTRAINT chk_reg_responses CHECK (jsonb_typeof(dynamic_form_responses) = 'object')
);
CREATE INDEX IF NOT EXISTS idx_reg_student ON event_registrations (student_id, registration_date DESC);
CREATE INDEX IF NOT EXISTS idx_reg_event_status ON event_registrations (event_id, status);
CREATE INDEX IF NOT EXISTS idx_reg_date ON event_registrations (registration_date);

-- ===== 8. Email Verification Tokens Table =====
CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_type token_account_type NOT NULL,
  account_id UUID NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_evt_hash UNIQUE (token_hash)
);
CREATE INDEX IF NOT EXISTS idx_evt_account ON email_verification_tokens (account_type, account_id) WHERE used_at IS NULL;

-- ===== 9. Password Reset Tokens Table =====
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_type token_account_type NOT NULL,
  account_id UUID NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_prt_hash UNIQUE (token_hash)
);
CREATE INDEX IF NOT EXISTS idx_prt_account ON password_reset_tokens (account_type, account_id) WHERE used_at IS NULL;

-- ===== Update Triggers =====
DROP TRIGGER IF EXISTS trg_students_updated ON students;
CREATE TRIGGER trg_students_updated BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_admins_updated ON admins;
CREATE TRIGGER trg_admins_updated BEFORE UPDATE ON admins FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_orgs_updated ON organizations;
CREATE TRIGGER trg_orgs_updated BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated ON events;
CREATE TRIGGER trg_events_updated BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_reg_updated ON event_registrations;
CREATE TRIGGER trg_reg_updated BEFORE UPDATE ON event_registrations FOR EACH ROW EXECUTE FUNCTION set_updated_at();

