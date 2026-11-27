import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import {
  ExpirationPlugin,
  NetworkOnly,
  Serwist,
  StaleWhileRevalidate,
} from "serwist";
import {
  EVENTS_CACHE_MAX_AGE_SECONDS,
  EVENTS_CACHE_MAX_ENTRIES,
  EVENTS_CACHE_NAME,
  isApiRequest,
  isEventsApiRequest,
  isNavigationRequest,
  OFFLINE_PAGE_URL,
} from "@/lib/pwa/cache-policy";

/**
 * Service worker PWA (FRONTEND 10.3, S-23). `@serwist/next` mengganti
 * `self.__SW_MANIFEST` dengan daftar precache saat build webpack.
 *
 * Sengaja tidak memakai `defaultCache`: aturan bawaan Next meng-cache HTML
 * dan RSC, termasuk halaman terproteksi. Di sini hanya GET `/api/v1/events*`
 * yang di-cache; endpoint lain dan seluruh navigasi selalu lewat jaringan.
 */

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // Pembaruan menunggu konfirmasi pengguna lewat PwaRegistrar.
  skipWaiting: false,
  clientsClaim: true,
  fallbacks: {
    entries: [
      {
        url: OFFLINE_PAGE_URL,
        matcher: ({ request }) => isNavigationRequest(request),
      },
    ],
  },
  runtimeCaching: [
    {
      // A-11/A-12: satu-satunya respons API yang boleh di-cache.
      matcher: ({ url, request, sameOrigin }) =>
        sameOrigin && isEventsApiRequest(url, request.method),
      handler: new StaleWhileRevalidate({
        cacheName: EVENTS_CACHE_NAME,
        plugins: [
          new ExpirationPlugin({
            maxAgeSeconds: EVENTS_CACHE_MAX_AGE_SECONDS,
            maxEntries: EVENTS_CACHE_MAX_ENTRIES,
            purgeOnQuotaError: true,
          }),
        ],
      }),
    },
    {
      // Data pribadi dan mutasi: tidak pernah disimpan di cache.
      matcher: ({ url, sameOrigin }) => sameOrigin && isApiRequest(url),
      handler: new NetworkOnly(),
    },
    {
      // HTML tidak di-cache; saat offline fallback memakai `/~offline`.
      matcher: ({ request }) => isNavigationRequest(request),
      handler: new NetworkOnly(),
    },
  ],
});

self.addEventListener("message", (event) => {
  const data = event.data as { type?: string } | undefined;

  if (data?.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

serwist.addEventListeners();
