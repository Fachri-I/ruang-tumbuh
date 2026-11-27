import {
  STUDENT_REGISTRATION_FILTERS,
  type StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";

/** Tab P-14 (A-31): "Semua" tidak mengirim `status` ke API. */
export type RegistrantTab = "all" | StudentRegistrationFilter;

export const REGISTRANT_TABS: ReadonlyArray<{
  value: RegistrantTab;
  label: string;
}> = [
  { value: "all", label: "Semua" },
  { value: "PENDING", label: "Menunggu" },
  { value: "REGISTERED", label: "Diterima" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "CANCELLED", label: "Dibatalkan" },
];

/** Label `REGISTERED` bergantung pada `requiresSelection` (DESIGN_PLAN 3.8.3). */
export function registrantTabLabel(
  tab: RegistrantTab,
  requiresSelection: boolean,
): string {
  if (tab === "REGISTERED" && !requiresSelection) return "Terdaftar";

  return REGISTRANT_TABS.find((item) => item.value === tab)?.label ?? "Semua";
}

function isFilter(value: string): value is StudentRegistrationFilter {
  return (STUDENT_REGISTRATION_FILTERS as readonly string[]).includes(value);
}

/**
 * `?status=` tidak dikenal (mis. tautan lama) jatuh ke "Semua" agar halaman
 * tidak kosong tanpa penjelasan.
 */
export function parseRegistrantTab(
  value: string | string[] | undefined,
): RegistrantTab {
  const raw = Array.isArray(value) ? value[0] : value;

  return raw && isFilter(raw) ? raw : "all";
}

/** `?page=` tidak sah jatuh ke halaman 1. */
export function parseRegistrantPage(
  value: string | string[] | undefined,
): number {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) return 1;

  const parsed = Number(raw);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

/** URL P-14: parameter bawaan (`all`, halaman 1) tidak ditulis. */
export function registrantHref(
  eventId: string,
  tab: RegistrantTab,
  page = 1,
): string {
  const params = new URLSearchParams();

  if (tab !== "all") params.set("status", tab);
  if (page > 1) params.set("page", String(page));

  const query = params.toString();
  const base = `/organizer/events/${eventId}/registrations`;

  return query ? `${base}?${query}` : base;
}
