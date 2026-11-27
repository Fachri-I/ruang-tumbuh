import type {
  DisplayEventStatus,
  EventStatus,
  VerificationStatus,
} from "../constants/enums.js";

export interface EventStatusInput {
  status: EventStatus;
  eventDate?: Date | string | null;
  registrationDeadline?: Date | string | null;
  maxQuota?: number | null;
  currentRegistered: number;
}

/**
 * Menghitung status tampilan acara (3.8.1) secara deterministik.
 * Urutan evaluasi: CANCELLED, DRAFT, ENDED, REGISTRATION_CLOSED, QUOTA_FULL, OPEN.
 */
export function deriveDisplayStatus(
  event: EventStatusInput,
  now: Date = new Date(),
): DisplayEventStatus {
  if (event.status === "CANCELLED") {
    return "CANCELLED";
  }

  if (event.status === "DRAFT") {
    return "DRAFT";
  }

  // Acara PUBLISHED
  const nowDate = now.getTime();

  if (event.eventDate) {
    const eventTime = new Date(event.eventDate).getTime();
    if (nowDate >= eventTime) {
      return "ENDED";
    }
  }

  if (event.registrationDeadline) {
    const deadlineTime = new Date(event.registrationDeadline).getTime();
    if (nowDate >= deadlineTime) {
      return "REGISTRATION_CLOSED";
    }
  }

  if (
    event.maxQuota !== null &&
    event.maxQuota !== undefined &&
    event.currentRegistered >= event.maxQuota
  ) {
    return "QUOTA_FULL";
  }

  return "OPEN";
}

export type DisplayVerificationState =
  "NOT_SUBMITTED" | "PENDING" | "NEED_MORE_DOCS" | "REJECTED" | "APPROVED";

export function deriveVerificationState(
  status?: VerificationStatus | null,
  hasSubmission = true,
): DisplayVerificationState {
  if (!hasSubmission || !status) {
    return "NOT_SUBMITTED";
  }
  return status;
}

/**
 * Tab daftar acara penyelenggara (P-12, A-24). Urutan dan batasnya sama
 * dengan hitungan tab di `BACKEND` 3.4.
 */
export const ORGANIZER_EVENT_TABS = [
  "draft",
  "open",
  "closed",
  "ended",
  "cancelled",
] as const;
export type OrganizerEventTab = (typeof ORGANIZER_EVENT_TABS)[number];

export function tabCondition(
  event: EventStatusInput,
  tab: OrganizerEventTab,
  now: Date = new Date(),
): boolean {
  const displayStatus = deriveDisplayStatus(event, now);

  switch (tab) {
    case "draft":
      return displayStatus === "DRAFT";
    case "open":
      return displayStatus === "OPEN" || displayStatus === "QUOTA_FULL";
    case "closed":
      return displayStatus === "REGISTRATION_CLOSED";
    case "ended":
      return displayStatus === "ENDED";
    case "cancelled":
      return displayStatus === "CANCELLED";
  }
}

/**
 * Label human-readable Bahasa Indonesia untuk UI
 */
export const EVENT_STATUS_LABELS: Record<DisplayEventStatus, string> = {
  DRAFT: "Draf",
  OPEN: "Dibuka",
  QUOTA_FULL: "Kuota Penuh",
  REGISTRATION_CLOSED: "Pendaftaran Ditutup",
  ENDED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const REGISTRATION_STATUS_LABELS: Record<string, string> = {
  PENDING: "Menunggu",
  REGISTERED: "Terdaftar",
  ACCEPTED: "Diterima",
  REJECTED: "Ditolak",
  ATTENDED: "Hadir",
  CANCELLED: "Dibatalkan",
};

export const VERIFICATION_STATUS_LABELS: Record<
  DisplayVerificationState,
  string
> = {
  NOT_SUBMITTED: "Belum mengunggah",
  PENDING: "Menunggu tinjauan",
  NEED_MORE_DOCS: "Perlu dokumen tambahan",
  REJECTED: "Ditolak",
  APPROVED: "Terverifikasi",
};
