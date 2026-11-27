import type {
  DisplayEventStatus,
  DisplayVerificationState,
  RegistrationStatus,
} from "@ruang-tumbuh/shared";

/**
 * Label dan tone badge status (DESIGN_PLAN 3.8.1, FRONTEND 5.2).
 *
 * Label mengikuti glosarium kontrak; `REGISTERED` diterjemahkan di
 * `registrationLabel` karena bergantung pada `requiresSelection`.
 * Tone dipakai `StatusBadge` untuk memilih pasangan token `-bg`/`-ink`.
 */

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

export const EVENT_STATUS_LABELS: Record<DisplayEventStatus, string> = {
  DRAFT: "Draf",
  OPEN: "Dibuka",
  QUOTA_FULL: "Kuota Penuh",
  REGISTRATION_CLOSED: "Pendaftaran Ditutup",
  ENDED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  PENDING: "Menunggu seleksi",
  REGISTERED: "Terdaftar",
  REJECTED: "Ditolak",
  ATTENDED: "Hadir",
  CANCELLED: "Dibatalkan",
};

export const VERIFICATION_STATUS_LABELS: Record<
  DisplayVerificationState,
  string
> = {
  NOT_SUBMITTED: "Belum mengunggah dokumen",
  PENDING: "Menunggu verifikasi",
  NEED_MORE_DOCS: "Perlu dokumen tambahan",
  REJECTED: "Ditolak",
  APPROVED: "Terverifikasi",
};

export const STATUS_LABELS = {
  event: EVENT_STATUS_LABELS,
  registration: REGISTRATION_STATUS_LABELS,
  verification: VERIFICATION_STATUS_LABELS,
} as const;

export const STATUS_TONE: {
  event: Record<DisplayEventStatus, StatusTone>;
  registration: Record<RegistrationStatus, StatusTone>;
  verification: Record<DisplayVerificationState, StatusTone>;
} = {
  event: {
    DRAFT: "neutral",
    OPEN: "success",
    QUOTA_FULL: "warning",
    REGISTRATION_CLOSED: "warning",
    ENDED: "neutral",
    CANCELLED: "danger",
  },
  registration: {
    PENDING: "warning",
    REGISTERED: "success",
    REJECTED: "danger",
    ATTENDED: "success",
    CANCELLED: "danger",
  },
  verification: {
    NOT_SUBMITTED: "neutral",
    PENDING: "warning",
    NEED_MORE_DOCS: "info",
    REJECTED: "danger",
    APPROVED: "success",
  },
};

/**
 * `REGISTERED` berarti "Diterima" pada acara dengan seleksi dan "Terdaftar"
 * pada acara tanpa seleksi (DESIGN_PLAN 3.8.3).
 */
export function registrationLabel(requiresSelection: boolean): string {
  return requiresSelection ? "Diterima" : "Terdaftar";
}
