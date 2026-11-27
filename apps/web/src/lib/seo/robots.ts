import type { MetadataRoute } from "next";

/**
 * Path non-publik yang tidak boleh diindeks (FRONTEND 10.2). Halaman auth,
 * student, organizer, dan sistem juga mengirim `noindex` lewat metadata;
 * `robots.txt` menjadi lapisan pertama bagi perayap.
 */
export const PUBLIC_DISALLOW = [
  "/api/",
  "/login",
  "/signup",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
  "/student/",
  "/organizer/",
  "/system/",
];

export interface RobotsInput {
  isAdminHost: boolean;
  /** `WEB_URL` yang sudah tervalidasi (mis. `https://ruangtumbuh.id`). */
  siteUrl: string;
}

/**
 * Host publik mengizinkan katalog dan detail acara, sedangkan host admin
 * melarang semuanya (FRONTEND 10.2). Sitemap hanya dipasang pada host publik
 * karena di host admin tidak ada halaman yang boleh diindeks.
 */
export function buildRobots({
  isAdminHost,
  siteUrl,
}: RobotsInput): MetadataRoute.Robots {
  if (isAdminHost) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...PUBLIC_DISALLOW],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).toString(),
  };
}
