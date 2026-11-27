import type {
  CancelEventRequest,
  CreateEventRequest,
  OrganizerEventTab,
  UpdateEventRequest,
} from "@ruang-tumbuh/shared";
import { apiFetch, type ApiMeta } from "@/lib/api/client";
import type {
  CancelEventResult,
  OrganizerEvent,
  OrganizerEventCounts,
  OrganizerEventListItem,
} from "@/lib/types/contracts";

/** Ukuran halaman daftar acara P-12 (A-24: bawaan 20, maksimum 50). */
export const ORGANIZER_EVENT_PAGE_SIZE = 20;

export interface OrganizerEventListQuery {
  tab?: OrganizerEventTab;
  page?: number;
  pageSize?: number;
}

export interface OrganizerEventListResult {
  data: OrganizerEventListItem[];
  meta: ApiMeta;
}

const COUNT_KEYS = [
  "all",
  "draft",
  "open",
  "closed",
  "ended",
  "cancelled",
] as const satisfies ReadonlyArray<keyof OrganizerEventCounts>;

/**
 * `meta.counts` A-24 dipakai tab P-12. Respons tanpa `counts` yang lengkap
 * (mis. proxy lama) dianggap tidak tersedia agar tab tidak menampilkan angka
 * palsu.
 */
export function readOrganizerEventCounts(
  meta: ApiMeta,
): OrganizerEventCounts | null {
  const value = meta.counts;

  if (!value || typeof value !== "object") return null;

  const counts = value as Record<string, unknown>;

  if (COUNT_KEYS.some((key) => typeof counts[key] !== "number")) {
    return null;
  }

  return {
    all: counts.all as number,
    draft: counts.draft as number,
    open: counts.open as number,
    closed: counts.closed as number,
    ended: counts.ended as number,
    cancelled: counts.cancelled as number,
  };
}

/**
 * A-24: acara milik penyelenggara, urut `updated_at DESC`. `tab` kosong
 * berarti semua acara; hanya baris yang belum dihapus yang dikembalikan.
 */
export async function getOrganizerEvents(
  query: OrganizerEventListQuery = {},
): Promise<OrganizerEventListResult> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? ORGANIZER_EVENT_PAGE_SIZE;
  const { data, meta } = await apiFetch<OrganizerEventListItem[]>(
    "/organizer/events",
    {
      query: {
        tab: query.tab,
        page,
        pageSize,
      },
    },
  );

  return {
    data,
    meta: meta ?? {
      page,
      pageSize,
      totalItems: data.length,
      totalPages: 1,
    },
  };
}

/** A-25: membuat draf. Hanya `title` wajib (D-10). */
export async function createEvent(
  input: CreateEventRequest,
): Promise<OrganizerEvent> {
  const { data } = await apiFetch<OrganizerEvent>("/organizer/events", {
    method: "POST",
    body: input,
  });

  return data;
}

/** A-26: detail acara milik penyelenggara; `404` untuk acara organisasi lain. */
export async function getOrganizerEvent(
  eventId: string,
): Promise<OrganizerEvent> {
  const { data } = await apiFetch<OrganizerEvent>(
    `/organizer/events/${eventId}`,
  );

  return data;
}

/** A-27: JSON merge; hanya field yang dikirim yang berubah. */
export async function updateEvent(
  eventId: string,
  input: UpdateEventRequest,
): Promise<OrganizerEvent> {
  const { data } = await apiFetch<OrganizerEvent>(
    `/organizer/events/${eventId}`,
    { method: "PATCH", body: input },
  );

  return data;
}

/** A-28: menerbitkan draf yang sudah lengkap. */
export async function publishEvent(eventId: string): Promise<OrganizerEvent> {
  const { data } = await apiFetch<OrganizerEvent>(
    `/organizer/events/${eventId}/publish`,
    { method: "POST" },
  );

  return data;
}

/**
 * A-29: membatalkan acara `PUBLISHED` yang belum selesai. Baris pendaftaran
 * tidak diubah; `notifiedCount` adalah jumlah email yang diantrekan.
 */
export async function cancelEvent(
  eventId: string,
  input: CancelEventRequest,
): Promise<CancelEventResult> {
  const { data } = await apiFetch<CancelEventResult>(
    `/organizer/events/${eventId}/cancel`,
    { method: "POST", body: input },
  );

  return data;
}

/** A-30: soft delete draf. `409 EVENT_NOT_DELETABLE` untuk acara terbit. */
export async function deleteEvent(eventId: string): Promise<void> {
  await apiFetch<void>(`/organizer/events/${eventId}`, { method: "DELETE" });
}
