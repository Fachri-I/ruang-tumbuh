-- =============================================================================
-- Migration: 0002_name_orgverdoc_size_check.sql
-- Description: Samakan nama CHECK ukuran berkas dengan skema Drizzle
--              (`chk_orgverdoc_size`) agar uji constraint dan pemetaan galat
--              memakai nama yang stabil. (W2-15)
-- =============================================================================

ALTER TABLE organization_verification_documents
  DROP CONSTRAINT IF EXISTS organization_verification_documents_size_bytes_check;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_orgverdoc_size'
      AND conrelid = 'organization_verification_documents'::regclass
  ) THEN
    ALTER TABLE organization_verification_documents
      ADD CONSTRAINT chk_orgverdoc_size
      CHECK (size_bytes > 0 AND size_bytes <= 5242880);
  END IF;
END
$$;
