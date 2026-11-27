import {
  VERIFICATION_STATUS,
  type VerificationStatus,
} from "@ruang-tumbuh/shared";

/** Tab P-15 (A-38): satu tab per status pengajuan. */
export type AdminVerificationTab = VerificationStatus;

export const ADMIN_VERIFICATION_TABS: ReadonlyArray<{
  value: AdminVerificationTab;
  label: string;
}> = [
  { value: "PENDING", label: "Menunggu" },
  { value: "NEED_MORE_DOCS", label: "Perlu dokumen tambahan" },
  { value: "APPROVED", label: "Terverifikasi" },
  { value: "REJECTED", label: "Ditolak" },
];

export const DEFAULT_ADMIN_VERIFICATION_TAB: AdminVerificationTab = "PENDING";

function isVerificationStatus(value: string): value is AdminVerificationTab {
  return (VERIFICATION_STATUS as readonly string[]).includes(value);
}

/** `?status=` tidak dikenal jatuh ke `PENDING` (bawaan A-38). */
export function parseAdminVerificationTab(
  value: string | string[] | undefined,
): AdminVerificationTab {
  const raw = Array.isArray(value) ? value[0] : value;

  return raw && isVerificationStatus(raw)
    ? raw
    : DEFAULT_ADMIN_VERIFICATION_TAB;
}

/** `?page=` tidak sah jatuh ke halaman 1. */
export function parseAdminQueuePage(
  value: string | string[] | undefined,
): number {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) return 1;

  const parsed = Number(raw);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

/** URL P-15: parameter bawaan (`PENDING`, halaman 1) tidak ditulis. */
export function adminQueueHref(tab: AdminVerificationTab, page = 1): string {
  const params = new URLSearchParams();

  if (tab !== DEFAULT_ADMIN_VERIFICATION_TAB) params.set("status", tab);
  if (page > 1) params.set("page", String(page));

  const query = params.toString();

  return query ? `/verifications?${query}` : "/verifications";
}

/** P-16: `/verifications/[id]`. */
export function adminVerificationHref(verificationId: string): string {
  return `/verifications/${verificationId}`;
}
