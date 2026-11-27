import {
  ORGANIZER_EVENT_TABS,
  type OrganizerEventTab,
} from "@ruang-tumbuh/shared";

/** Tab P-12 (A-24): "Semua" tidak mengirim `tab` ke API. */
export type OrganizerEventsTab = "all" | OrganizerEventTab;

export const ORGANIZER_EVENTS_TABS: ReadonlyArray<{
  value: OrganizerEventsTab;
  label: string;
}> = [
  { value: "all", label: "Semua" },
  { value: "draft", label: "Draf" },
  { value: "open", label: "Dibuka" },
  { value: "closed", label: "Pendaftaran ditutup" },
  { value: "ended", label: "Selesai" },
  { value: "cancelled", label: "Dibatalkan" },
];

function isTab(value: string): value is OrganizerEventTab {
  return (ORGANIZER_EVENT_TABS as readonly string[]).includes(value);
}

/**
 * `?tab=` tidak dikenal (mis. tautan lama) jatuh ke "Semua" agar halaman
 * tidak kosong tanpa penjelasan.
 */
export function parseOrganizerEventsTab(
  value: string | string[] | undefined,
): OrganizerEventsTab {
  const raw = Array.isArray(value) ? value[0] : value;

  return raw && isTab(raw) ? raw : "all";
}

/** `?page=` tidak sah jatuh ke halaman 1. */
export function parseOrganizerEventsPage(
  value: string | string[] | undefined,
): number {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) return 1;

  const parsed = Number(raw);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

/** URL P-12: parameter bawaan (`all`, halaman 1) tidak ditulis. */
export function organizerEventsHref(tab: OrganizerEventsTab, page = 1): string {
  const params = new URLSearchParams();

  if (tab !== "all") params.set("tab", tab);
  if (page > 1) params.set("page", String(page));

  const query = params.toString();

  return query ? `/organizer/events?${query}` : "/organizer/events";
}
