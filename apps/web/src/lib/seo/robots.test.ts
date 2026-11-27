import { describe, expect, it } from "vitest";
import { buildRobots, PUBLIC_DISALLOW } from "./robots";

const SITE_URL = "https://ruangtumbuh.test";

describe("buildRobots", () => {
  it("mengizinkan katalog publik dan melarang halaman non-publik", () => {
    const robots = buildRobots({ isAdminHost: false, siteUrl: SITE_URL });

    expect(robots.rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: [...PUBLIC_DISALLOW],
    });
    expect(robots.sitemap).toBe("https://ruangtumbuh.test/sitemap.xml");
  });

  it("memuat path auth, mahasiswa, penyelenggara, sistem, dan API", () => {
    expect(PUBLIC_DISALLOW).toEqual(
      expect.arrayContaining([
        "/login",
        "/signup",
        "/verify-email",
        "/forgot-password",
        "/reset-password",
        "/student/",
        "/organizer/",
        "/system/",
        "/api/",
      ]),
    );
  });

  it("melarang seluruh host admin tanpa sitemap", () => {
    const robots = buildRobots({ isAdminHost: true, siteUrl: SITE_URL });

    expect(robots.rules).toEqual({ userAgent: "*", disallow: "/" });
    expect(robots.sitemap).toBeUndefined();
  });

  it("membentuk URL sitemap dari WEB_URL, termasuk subpath", () => {
    const robots = buildRobots({
      isAdminHost: false,
      siteUrl: "https://contoh.test/ruang-tumbuh",
    });

    expect(robots.sitemap).toBe("https://contoh.test/sitemap.xml");
  });
});
