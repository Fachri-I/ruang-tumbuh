import { UPLOAD_LIMITS, type UploadPurpose } from "@ruang-tumbuh/shared";

export type UploadBucketKind = "posters" | "legal";

export interface UploadRule {
  /** Prefix key di bucket (BACKEND 9.1). */
  prefix: string;
  /** Bucket tujuan: poster publik atau dokumen legalitas privat. */
  bucket: UploadBucketKind;
  mimeTypes: readonly string[];
  maxBytes: number;
}

/**
 * Aturan unggah per tujuan (S-24, D-16). Batas ukuran dan MIME berasal dari
 * `packages/shared` agar Frontend dan Backend memakai angka yang sama.
 */
export const UPLOAD_RULES: Record<UploadPurpose, UploadRule> = {
  POSTER: {
    prefix: "posters",
    bucket: "posters",
    mimeTypes: UPLOAD_LIMITS.POSTER.ALLOWED_MIMES,
    maxBytes: UPLOAD_LIMITS.POSTER.MAX_SIZE_BYTES,
  },
  VERIFICATION_DOCUMENT: {
    prefix: "legal-documents",
    bucket: "legal",
    mimeTypes: UPLOAD_LIMITS.VERIFICATION_DOCUMENT.ALLOWED_MIMES,
    maxBytes: UPLOAD_LIMITS.VERIFICATION_DOCUMENT.MAX_SIZE_BYTES,
  },
};

/**
 * Ekstensi diturunkan dari MIME yang lolos daftar putih, bukan dari nama
 * berkas klien (BACKEND 9.1).
 */
const MIME_EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function extensionForMime(mimeType: string): string | null {
  return MIME_EXTENSIONS[mimeType] ?? null;
}

/** Key wajib berawalan prefix dan folder organisasi pemanggil (cegah IDOR). */
export function objectKeyPrefix(
  purpose: UploadPurpose,
  organizationId: string,
): string {
  return `${UPLOAD_RULES[purpose].prefix}/${organizationId}/`;
}
