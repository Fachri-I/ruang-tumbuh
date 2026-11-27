import type { EventDetail, EventSummary } from "@/lib/types/contracts";
import { apiFetch, type ApiMeta } from "@/lib/api/client";

/** Ukuran halaman katalog (A-11: bawaan 12, maksimum 24). */
export const CATALOG_PAGE_SIZE = 12;

export interface CatalogResult {
  data: EventSummary[];
  meta: ApiMeta;
}

/**
 * A-11: katalog publik yang sedang membuka pendaftaran. Amplop
 * `{ data, meta }`; `meta` selalu ada pada kontrak, fallback dipertahankan
 * agar komponen tidak gagal bila proxy memangkasnya.
 */
export async function getCatalog(
  page: number,
  pageSize: number = CATALOG_PAGE_SIZE,
): Promise<CatalogResult> {
  const { data, meta } = await apiFetch<EventSummary[]>("/events", {
    query: { page, pageSize },
  });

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

/**
 * A-12: detail acara publik. Deskripsi Markdown sudah disanitasi API (S-15).
 * `404 NOT_FOUND` untuk draf, acara terhapus, dan ID tak dikenal.
 */
export async function getEvent(eventId: string): Promise<EventDetail> {
  const { data } = await apiFetch<EventDetail>(`/events/${eventId}`);

  return data;
}
