import { describe, expect, it, vi } from "vitest";
import {
  buildSitemapEntries,
  collectPublishedEvents,
  SITEMAP_MAX_PAGES,
  SITEMAP_PAGE_SIZE,
  type SitemapEventPage,
} from "./sitemap";

const SITE_URL = "https://ruangtumbuh.test";

describe("collectPublishedEvents", () => {
  it("mengambil acara halaman demi halaman sampai totalPages", async () => {
    const loadPage = vi.fn(async (page: number): Promise<SitemapEventPage> => ({
      data: page === 1 ? [{ id: "a" }, { id: "b" }] : [{ id: "c" }],
      meta: { totalPages: 2 },
    }));

    const events = await collectPublishedEvents(loadPage);

    expect(events).toEqual([{ id: "a" }, { id: "b" }, { id: "c" }]);
    expect(loadPage).toHaveBeenCalledTimes(2);
    expect(loadPage).toHaveBeenNthCalledWith(1, 1, SITEMAP_PAGE_SIZE);
    expect(loadPage).toHaveBeenNthCalledWith(2, 2, SITEMAP_PAGE_SIZE);
  });

  it("berhenti saat halaman kosong atau meta tidak ada", async () => {
    const loadPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: "a" }] })
      .mockResolvedValueOnce({ data: [] });

    await expect(collectPublishedEvents(loadPage, 12)).resolves.toEqual([
      { id: "a" },
    ]);
    // Tanpa `meta`, kontrak A-11 dianggap satu halaman.
    expect(loadPage).toHaveBeenCalledTimes(1);
  });

  it("melanjutkan ke halaman berikutnya saat meta menyatakan masih ada", async () => {
    const loadPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: "a" }], meta: { totalPages: 2 } })
      .mockResolvedValueOnce({ data: [] });

    await expect(collectPublishedEvents(loadPage, 12)).resolves.toEqual([
      { id: "a" },
    ]);
    expect(loadPage).toHaveBeenCalledTimes(2);
  });

  it("menghapus duplikat ID dan menghormati batas halaman", async () => {
    const loadPage = vi.fn(async (page: number) => ({
      data: [{ id: page % 2 === 0 ? "sama" : "beda" }],
      meta: { totalPages: 100 },
    }));

    const events = await collectPublishedEvents(loadPage, 24, 3);

    expect(events.map((event) => event.id)).toEqual(["beda", "sama"]);
    expect(loadPage).toHaveBeenCalledTimes(3);
    expect(SITEMAP_MAX_PAGES).toBe(50);
  });

  it("mempertahankan hasil yang sudah didapat saat API gagal", async () => {
    const loadPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: "a" }], meta: { totalPages: 3 } })
      .mockRejectedValueOnce(new Error("jaringan putus"));

    await expect(collectPublishedEvents(loadPage)).resolves.toEqual([
      { id: "a" },
    ]);
    expect(loadPage).toHaveBeenCalledTimes(2);
  });
});

describe("buildSitemapEntries", () => {
  it("memuat P-01 sebagai prioritas tertinggi dan detail acara absolut", () => {
    const entries = buildSitemapEntries({
      siteUrl: SITE_URL,
      events: [{ id: "event-1" }, { id: "event-2" }],
    });

    expect(entries).toEqual([
      {
        url: "https://ruangtumbuh.test/",
        changeFrequency: "daily",
        priority: 1,
      },
      {
        url: "https://ruangtumbuh.test/events/event-1",
        changeFrequency: "weekly",
        priority: 0.8,
      },
      {
        url: "https://ruangtumbuh.test/events/event-2",
        changeFrequency: "weekly",
        priority: 0.8,
      },
    ]);
  });

  it("tetap memuat P-01 saat tidak ada acara", () => {
    expect(buildSitemapEntries({ siteUrl: SITE_URL, events: [] })).toHaveLength(
      1,
    );
  });
});
