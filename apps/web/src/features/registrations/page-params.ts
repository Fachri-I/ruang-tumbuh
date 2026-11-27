import {
  STUDENT_REGISTRATION_FILTERS,
  type StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";

/** Tab P-08 (UIUX): "Semua" tidak mengirim `status` ke A-16. */
export type RegistrationTab = "all" | StudentRegistrationFilter;

export const REGISTRATION_TABS: ReadonlyArray<{
  value: RegistrationTab;
  label: string;
}> = [
  { value: "all", label: "Semua" },
  { value: "PENDING", label: "Menunggu" },
  { value: "REGISTERED", label: "Terdaftar / Diterima" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "CANCELLED", label: "Dibatalkan" },
];

function isFilter(value: string): value is StudentRegistrationFilter {
  return (STUDENT_REGISTRATION_FILTERS as readonly string[]).includes(value);
}

/**
 * `?status=` tidak dikenal (mis. tautan lama) jatuh ke "Semua" agar halaman
 * tidak kosong tanpa penjelasan.
 */
export function parseRegistrationTab(
  value: string | string[] | undefined,
): RegistrationTab {
  const raw = Array.isArray(value) ? value[0] : value;

  return raw && isFilter(raw) ? raw : "all";
}

/** `?page=` tidak sah jatuh ke halaman 1. */
export function parseRegistrationPage(
  value: string | string[] | undefined,
): number {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) return 1;

  const parsed = Number(raw);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

/** URL P-08: parameter bawaan (`all`, halaman 1) tidak ditulis. */
export function registrationHref(tab: RegistrationTab, page = 1): string {
  const params = new URLSearchParams();

  if (tab !== "all") params.set("status", tab);
  if (page > 1) params.set("page", String(page));

  const query = params.toString();

  return query ? `/student/registrations?${query}` : "/student/registrations";
}
