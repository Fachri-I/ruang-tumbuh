import type { MetadataRoute } from "next";
import { serverFetch } from "@/lib/api/server";
import { getServerEnv } from "@/lib/env";
import {
  buildSitemapEntries,
  collectPublishedEvents,
  SITEMAP_PAGE_SIZE,
  type SitemapEvent,
} from "@/lib/seo/sitemap";
import type { EventSummary } from "@/lib/types/contracts";

/** ISR satu jam; katalog publik sendiri memakai revalidate 60 detik. */
export const revalidate = 3600;

/**
 * `/sitemap.xml` (FRONTEND 10.2): P-01 dan acara `PUBLISHED` dari A-11,
 * halaman demi halaman. Bila API belum siap, sitemap tetap memuat P-01 agar
 * build tidak gagal.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { WEB_URL } = getServerEnv();

  const events = await collectPublishedEvents(async (page, pageSize) => {
    const { data, meta } = await serverFetch<EventSummary[]>("/events", {
      query: { page, pageSize },
      revalidate: 3600,
      tags: ["events"],
    });

    const summaries: SitemapEvent[] = data.map((event) => ({ id: event.id }));

    return {
      data: summaries,
      ...(meta?.totalPages !== undefined
        ? { meta: { totalPages: meta.totalPages } }
        : {}),
    };
  }, SITEMAP_PAGE_SIZE);

  return buildSitemapEntries({ siteUrl: WEB_URL, events });
}
