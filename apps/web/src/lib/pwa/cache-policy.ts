/**
 * Kebijakan cache service worker (FRONTEND 10.3, S-23).
 *
 * Hanya `GET /api/v1/events*` yang boleh disimpan di cache. Endpoint
 * `/api/v1/*` lain berisi data pribadi dan harus selalu lewat jaringan. Fungsi
 * di sini murni agar kebijakan yang dipakai `src/app/sw.ts` dapat diuji tanpa
 * menjalankan service worker.
 */

/** Prefiks A-11/A-12 (katalog dan detail acara publik). */
export const EVENTS_API_PREFIX = "/api/v1/events";

/** Prefiks seluruh API versi 1; sisanya tidak pernah di-cache. */
export const API_PREFIX = "/api/v1";

export const EVENTS_CACHE_NAME = "ruang-tumbuh-events";
export const EVENTS_CACHE_MAX_AGE_SECONDS = 60;
/** 24 = ukuran halaman maksimum A-11; cukup untuk beberapa halaman katalog. */
export const EVENTS_CACHE_MAX_ENTRIES = 24;

/** Halaman cadangan yang diprecache Serwist. */
export const OFFLINE_PAGE_URL = "/~offline";

/** A-11/A-12 hanya di-cache untuk GET; mutasi lain selalu ke jaringan. */
export function isEventsApiRequest(url: URL, method = "GET"): boolean {
  if (method.toUpperCase() !== "GET") return false;

  return (
    url.pathname === EVENTS_API_PREFIX ||
    url.pathname.startsWith(`${EVENTS_API_PREFIX}/`)
  );
}

/** Seluruh endpoint `/api/v1/*` (termasuk events) untuk aturan NetworkOnly. */
export function isApiRequest(url: URL): boolean {
  return (
    url.pathname === API_PREFIX || url.pathname.startsWith(`${API_PREFIX}/`)
  );
}

/**
 * Navigasi dokumen (HTML). Saat offline, handler NetworkOnly memakai fallback
 * `/~offline` melalui `fallbacks` Serwist.
 */
export function isNavigationRequest(request: {
  destination?: string;
  mode?: string;
}): boolean {
  return request.mode === "navigate" || request.destination === "document";
}
