import {
  deriveVerificationState,
  UPLOAD_LIMITS,
  type DisplayVerificationState,
} from "@ruang-tumbuh/shared";
import type {
  VerificationDocumentRecord,
  VerificationOverviewRecord,
  VerificationSubmissionRecord,
} from "./organizer-verification.repository.js";

/** Objek `VerificationSubmission` (DESIGN_PLAN 3.8.3). */
export interface VerificationDocumentDto {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  /** D-21: objek sudah dihapus sesuai retensi, metadata tetap tampil. */
  purged: boolean;
}

export interface VerificationSubmissionDto {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";
  notes: string | null;
  createdAt: string;
  reviewedAt: string | null;
  documents: VerificationDocumentDto[];
}

export interface OrganizerVerificationDto {
  verificationState: DisplayVerificationState;
  emailVerified: boolean;
  canSubmit: boolean;
  current: VerificationSubmissionDto | null;
  history: VerificationSubmissionDto[];
  limits: {
    maxFiles: number;
    maxFileSizeBytes: number;
    allowedMimeTypes: string[];
  };
}

/**
 * Presenter eksplisit: `document_key` dan URL berkas tidak pernah ikut ke
 * respons (S-11, DESIGN_PLAN 3.8.3).
 */
export function toVerificationDocumentDto(
  document: VerificationDocumentRecord,
): VerificationDocumentDto {
  return {
    id: document.id,
    originalFilename: document.originalFilename,
    mimeType: document.mimeType,
    sizeBytes: document.sizeBytes,
    createdAt: document.createdAt.toISOString(),
    purged: document.purgedAt !== null,
  };
}

export function toVerificationSubmissionDto(
  submission: VerificationSubmissionRecord,
): VerificationSubmissionDto {
  return {
    id: submission.id,
    status: submission.status,
    notes: submission.notes,
    createdAt: submission.createdAt.toISOString(),
    reviewedAt: submission.reviewedAt?.toISOString() ?? null,
    documents: submission.documents.map(toVerificationDocumentDto),
  };
}

export function toOrganizerVerificationDto(
  overview: VerificationOverviewRecord,
): OrganizerVerificationDto {
  const emailVerified = overview.emailVerifiedAt !== null;
  const verificationState = deriveVerificationState(
    overview.verificationStatus,
    overview.submissions.length > 0,
  );
  const [current, ...history] = overview.submissions;
  const limits = UPLOAD_LIMITS.VERIFICATION_DOCUMENT;

  return {
    verificationState,
    emailVerified,
    canSubmit:
      emailVerified &&
      (verificationState === "NOT_SUBMITTED" ||
        verificationState === "NEED_MORE_DOCS"),
    current: current ? toVerificationSubmissionDto(current) : null,
    history: history.map(toVerificationSubmissionDto),
    limits: {
      maxFiles: limits.MAX_FILES,
      maxFileSizeBytes: limits.MAX_SIZE_BYTES,
      allowedMimeTypes: [...limits.ALLOWED_MIMES],
    },
  };
}
