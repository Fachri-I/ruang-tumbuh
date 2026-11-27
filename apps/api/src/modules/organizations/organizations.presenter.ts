import {
  deriveVerificationState,
  type DisplayVerificationState,
} from "@ruang-tumbuh/shared";
import type { OrganizerEventListItemDto } from "../events/events.presenter.js";
import type { OrganizerDashboardCounts } from "../events/events.repository.js";
import type { OrganizerProfileRecord } from "./organizations.repository.js";

/** Objek kontrak A-19 (DESIGN_PLAN 3.8.5). */
export interface OrganizerProfileDto {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  emailVerifiedAt: string | null;
  verificationState: DisplayVerificationState;
  approvedAt: string | null;
}

/** Objek kontrak A-23 (DESIGN_PLAN 3.8.3). */
export interface OrganizerDashboardDto {
  counts: OrganizerDashboardCounts;
  recentEvents: OrganizerEventListItemDto[];
}

/**
 * Presenter eksplisit agar `password_hash`, `deleted_at`, dan kolom internal
 * lain tidak pernah ikut ke respons (S-11).
 */
export function toOrganizerProfileDto(
  record: OrganizerProfileRecord,
): OrganizerProfileDto {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    createdAt: record.createdAt.toISOString(),
    emailVerifiedAt: record.emailVerifiedAt?.toISOString() ?? null,
    verificationState: deriveVerificationState(
      record.verificationStatus,
      record.hasSubmission,
    ),
    approvedAt: record.approvedAt?.toISOString() ?? null,
  };
}
