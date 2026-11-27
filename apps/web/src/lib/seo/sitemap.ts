import type { MetadataRoute } from "next";

/**
 * Sitemap publik (FRONTEND 10.2): P-01 dan seluruh acara `PUBLISHED` dari A-11.
 * A-11 membatasi `pageSize` maksimum 24, jadi pengambilan dilakukan halaman
 * demi halaman. `lastModified` tidak diisi karena objek A-11 tidak memuat
 * tanggal perubahan acara.
 */

export const SITEMAP_PAGE_SIZE = 24;
/** Batas aman agar sitemap tidak pernah berputar tanpa akhir. */
export const SITEMAP_MAX_PAGES = 50;

export interface SitemapEvent {
  id: string;
}

export interface SitemapEventPage {
  data: SitemapEvent[];
  meta?: { totalPages?: number };
}

export type SitemapPageLoader = (
  page: number,
  pageSize: number,
) => Promise<SitemapEventPage>;

/**
 * Mengumpulkan acara dari A-11 sampai halaman terakhir. Bila API gagal pada
 * halaman tertentu, acara yang sudah terkumpul tetap dipakai agar sitemap
 * tidak kosong total saat API sedang bermasalah.
 */
export async function collectPublishedEvents(
  loadPage: SitemapPageLoader,
  pageSize = SITEMAP_PAGE_SIZE,
  maxPages = SITEMAP_MAX_PAGES,
): Promise<SitemapEvent[]> {
  const events = new Map<string, SitemapEvent>();

  for (let page = 1; page <= maxPages; page += 1) {
    let result: SitemapEventPage;

    try {
      result = await loadPage(page, pageSize);
    } catch {
      break;
    }

    for (const event of result.data) {
      events.set(event.id, event);
    }

    const totalPages = result.meta?.totalPages ?? page;

    if (result.data.length === 0 || page >= totalPages) break;
  }

  return [...events.values()];
}

export interface SitemapInput {
  /** `WEB_URL` yang sudah tervalidasi. */
  siteUrl: string;
  events: SitemapEvent[];
}

export function buildSitemapEntries({
  siteUrl,
  events,
}: SitemapInput): MetadataRoute.Sitemap {
  return [
    {
      url: new URL("/", siteUrl).toString(),
      changeFrequency: "daily",
      priority: 1,
    },
    ...events.map((event) => ({
      url: new URL(`/events/${event.id}`, siteUrl).toString(),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
