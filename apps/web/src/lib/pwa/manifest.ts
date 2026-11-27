import type { MetadataRoute } from "next";

/**
 * Manifest PWA (FRONTEND 10.3, F-19): nama, mode standalone, warna token
 * primer/kanvas, dan tiga ikon (192, 512, maskable). Berkas ikon berada di
 * `public/icons`.
 */
export function buildManifest(): MetadataRoute.Manifest {
  return {
    name: "Ruang Tumbuh",
    short_name: "Ruang Tumbuh",
    description:
      "Temukan seminar, workshop, dan kepanitiaan kampus dari organisasi terverifikasi, lalu daftar dalam satu klik.",
    lang: "id",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F8FAFC",
    theme_color: "#2563EB",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
