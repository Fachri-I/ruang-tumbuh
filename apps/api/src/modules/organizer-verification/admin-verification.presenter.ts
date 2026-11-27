import { isAutoValidatedDomain } from "@ruang-tumbuh/shared";
import type {
  AdminVerificationDetailRecord,
  AdminVerificationQueueRow,
} from "./admin-verification.repository.js";
import {
  toVerificationSubmissionDto,
  type VerificationSubmissionDto,
} from "./organizer-verification.presenter.js";

export interface AdminVerificationQueueItemDto {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";
  createdAt: string;
  reviewedAt: string | null;
  documentCount: number;
  isOverdue: boolean;
  organization: { id: string; name: string; email: string };
}

export interface AdminVerificationQueueMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  counts: Record<AdminVerificationQueueItemDto["status"], number>;
  overdueCount: number;
}

export interface AdminVerificationQueueDto {
  data: AdminVerificationQueueItemDto[];
  meta: AdminVerificationQueueMeta;
}

export interface AdminVerificationDetailDto
  extends VerificationSubmissionDto {
  reviewedBy: { id: string; fullName: string } | null;
  organization: {
    id: string;
    name: string;
    email: string;
    emailDomain: string;
    domainAutoValidated: boolean;
    createdAt: string;
    emailVerifiedAt: string | null;
  };
  history: VerificationSubmissionDto[];
}

export interface PreviewUrlDto {
  url: string;
  expiresAt: string;
  mimeType: string;
  originalFilename: string;
}

function emailDomain(email: string): string {
  const atIndex = email.lastIndexOf("@");
  return atIndex > 0 && atIndex < email.length - 1
    ? email.slice(atIndex + 1).toLowerCase()
    : "";
}

export function toAdminVerificationQueueItemDto(
  row: AdminVerificationQueueRow,
  overdueBefore: Date,
): AdminVerificationQueueItemDto {
  return {
    id: row.id,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    documentCount: row.documentCount,
    isOverdue: row.status === "PENDING" && row.createdAt < overdueBefore,
    organization: {
      id: row.organization.id,
      name: row.organization.name,
      email: row.organization.email,
    },
  };
}

/**
 * A-39: detail pengajuan + organisasi + peninjau + riwayat. Presenter tetap
 * tidak memuat `document_key` maupun URL berkas (S-11).
 */
export function toAdminVerificationDetailDto(
  record: AdminVerificationDetailRecord,
): AdminVerificationDetailDto {
  const domain = emailDomain(record.organization.email);

  return {
    ...toVerificationSubmissionDto(record.verification),
    reviewedBy: record.reviewedBy,
    organization: {
      id: record.organization.id,
      name: record.organization.name,
      email: record.organization.email,
      emailDomain: domain,
      domainAutoValidated: isAutoValidatedDomain(record.organization.email),
      createdAt: record.organization.createdAt.toISOString(),
      emailVerifiedAt:
        record.organization.emailVerifiedAt?.toISOString() ?? null,
    },
    history: record.history.map(toVerificationSubmissionDto),
  };
}
