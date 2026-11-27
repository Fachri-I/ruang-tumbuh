-- =============================================================================
-- Migration: 0001_add_purged_at.sql
-- Description: Add purged_at to organization_verification_documents (D-21)
-- =============================================================================

ALTER TABLE organization_verification_documents
  ADD COLUMN IF NOT EXISTS purged_at TIMESTAMPTZ;

COMMENT ON COLUMN organization_verification_documents.purged_at IS
  'Waktu objek berkas dihapus sesuai retensi; baris dan metadata tetap.';
