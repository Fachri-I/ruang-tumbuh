import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetProxyEnvCache } from "@/lib/env";
import { proxy } from "./proxy";

function toBase64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function tokenFor(accountType: string): string {
  return `header.${toBase64Url({ account_type: accountType })}.signature`;
}

function makeRequest(
  url: string,
  options: { host?: string; cookie?: string } = {},
): NextRequest {
  const headers = new Headers();

  if (options.host) headers.set("host", options.host);
  if (options.cookie) headers.set("cookie", options.cookie);

  return new NextRequest(url, { headers });
}

function rewritePath(response: Response): string | null {
  const target = response.headers.get("x-middleware-rewrite");

  return target ? new URL(target).pathname : null;
}

function isPassThrough(response: Response): boolean {
  return response.headers.get("x-middleware-next") === "1";
}

beforeEach(() => {
  vi.stubEnv("ADMIN_HOST", "admin.localhost");
  vi.stubEnv("COOKIE_NAME_PUBLIC", "rt_session");
  vi.stubEnv("COOKIE_NAME_ADMIN", "rt_admin");
  vi.stubEnv("MAINTENANCE_MODE", "0");
  resetProxyEnvCache();
});

afterEach(() => {
  vi.unstubAllEnvs();
  resetProxyEnvCache();
});

describe("proxy: folder fisik admin tidak dapat dibuka langsung", () => {
  it.each(["http://localhost/adm", "http://localhost/adm/login"])(
    "menjawab 404 untuk %s di host publik",
    (url) => {
      const response = proxy(makeRequest(url, { host: "localhost" }));

      expect(response.status).toBe(404);
      expect(rewritePath(response)).toBe("/system/404");
    },
  );

  it.each([
    "http://admin.localhost/admin",
    "http://admin.localhost/admin/login",
    "http://admin.localhost/adm",
    "http://admin.localhost/adm/health",
  ])("menjawab 404 untuk %s di host admin", (url) => {
    const response = proxy(
      makeRequest(url, { host: "admin.localhost", cookie: "rt_admin=x" }),
    );

    expect(response.status).toBe(404);
    expect(rewritePath(response)).toBe("/system/404");
  });
});

describe("proxy: host admin", () => {
  it("mengalihkan request tanpa cookie admin ke /login", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/verifications", {
        host: "admin.localhost",
      }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://admin.localhost/login",
    );
  });

  it("membiarkan /login tanpa cookie agar P-18 dapat dirender", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/login", { host: "admin.localhost" }),
    );

    expect(rewritePath(response)).toBe("/adm/login");
  });

  it("meneruskan aset gambar /images/logo.png di host admin tanpa 404", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/images/logo.png", {
        host: "admin.localhost",
      }),
    );

    expect(isPassThrough(response)).toBe(true);
    expect(response.status).toBe(200);
  });

  it("membiarkan /health tanpa cookie agar pemeriksaan liveness berjalan", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/health", { host: "admin.localhost" }),
    );

    expect(rewritePath(response)).toBe("/adm/health");
  });

  it("me-rewrite / ke /adm dengan cookie admin", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/", {
        host: "admin.localhost",
        cookie: "rt_admin=x",
      }),
    );

    expect(rewritePath(response)).toBe("/adm");
  });

  it("me-rewrite /verifications/[id] ke /adm/verifications/[id]", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/verifications/abc", {
        host: "admin.localhost",
        cookie: "rt_admin=x",
      }),
    );

    expect(rewritePath(response)).toBe("/adm/verifications/abc");
  });

  it("menjawab 404 untuk path di luar peta halaman admin", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/events", {
        host: "admin.localhost",
        cookie: "rt_admin=x",
      }),
    );

    expect(response.status).toBe(404);
    expect(rewritePath(response)).toBe("/system/404");
  });

  it("melayani halaman sistem di host admin", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/system/404", {
        host: "admin.localhost",
      }),
    );

    expect(isPassThrough(response)).toBe(true);
  });
});

describe("proxy: host publik", () => {
  it("mengalihkan tamu ke login dengan next path + query", () => {
    const response = proxy(
      makeRequest("http://localhost/student/registrations?tab=active", {
        host: "localhost",
      }),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/login?next=%2Fstudent%2Fregistrations%3Ftab%3Dactive",
    );
  });

  it("mengizinkan mahasiswa membuka rute student", () => {
    const response = proxy(
      makeRequest("http://localhost/student/registrations", {
        host: "localhost",
        cookie: `rt_session=${tokenFor("STUDENT")}`,
      }),
    );

    expect(isPassThrough(response)).toBe(true);
  });

  it("mengalihkan penyelenggara dari rute student", () => {
    const response = proxy(
      makeRequest("http://localhost/student/profile", {
        host: "localhost",
        cookie: `rt_session=${tokenFor("ORGANIZER")}`,
      }),
    );

    expect(response.headers.get("location")).toBe("http://localhost/organizer");
  });

  it("mengalihkan mahasiswa dari rute organizer", () => {
    const response = proxy(
      makeRequest("http://localhost/organizer/events", {
        host: "localhost",
        cookie: `rt_session=${tokenFor("STUDENT")}`,
      }),
    );

    expect(response.headers.get("location")).toBe(
      "http://localhost/student/registrations",
    );
  });

  it("meneruskan halaman publik apa adanya", () => {
    expect(
      isPassThrough(
        proxy(makeRequest("http://localhost/", { host: "localhost" })),
      ),
    ).toBe(true);
    expect(
      isPassThrough(
        proxy(makeRequest("http://localhost/health", { host: "localhost" })),
      ),
    ).toBe(true);
  });

  it("tidak memblokir rute yang hanya berawalan /student atau /organizer", () => {
    const response = proxy(
      makeRequest("http://localhost/students-guide", { host: "localhost" }),
    );

    expect(isPassThrough(response)).toBe(true);
  });
});

describe("proxy: aset PWA dan SEO", () => {
  it.each(["/sw.js", "/manifest.webmanifest", "/~offline", "/sitemap.xml"])(
    "menjawab 404 untuk %s di host admin",
    (path) => {
      const response = proxy(
        makeRequest(`http://admin.localhost${path}`, {
          host: "admin.localhost",
          cookie: "rt_admin=x",
        }),
      );

      expect(response.status).toBe(404);
      expect(rewritePath(response)).toBe("/system/404");
    },
  );

  it("tetap melayani /robots.txt di host admin", () => {
    const response = proxy(
      makeRequest("http://admin.localhost/robots.txt", {
        host: "admin.localhost",
      }),
    );

    expect(isPassThrough(response)).toBe(true);
  });

  it.each([
    "/sw.js",
    "/manifest.webmanifest",
    "/~offline",
    "/sitemap.xml",
    "/robots.txt",
  ])("meneruskan %s di host publik", (path) => {
    const response = proxy(
      makeRequest(`http://localhost${path}`, { host: "localhost" }),
    );

    expect(isPassThrough(response)).toBe(true);
  });
});

describe("proxy: mode pemeliharaan dan API", () => {
  it("me-rewrite halaman ke /system/maintenance dengan status 503", () => {
    vi.stubEnv("MAINTENANCE_MODE", "1");
    resetProxyEnvCache();

    const response = proxy(
      makeRequest("http://localhost/events/abc", { host: "localhost" }),
    );

    expect(response.status).toBe(503);
    expect(rewritePath(response)).toBe("/system/maintenance");
  });

  it("tetap melayani halaman sistem saat pemeliharaan", () => {
    vi.stubEnv("MAINTENANCE_MODE", "1");
    resetProxyEnvCache();

    const response = proxy(
      makeRequest("http://localhost/system/404", { host: "localhost" }),
    );

    expect(isPassThrough(response)).toBe(true);
  });

  it("meneruskan /api/* apa adanya di kedua host", () => {
    const publicResponse = proxy(
      makeRequest("http://localhost/api/v1/events", { host: "localhost" }),
    );
    const adminResponse = proxy(
      makeRequest("http://admin.localhost/api/v1/health", {
        host: "admin.localhost",
      }),
    );

    expect(isPassThrough(publicResponse)).toBe(true);
    expect(isPassThrough(adminResponse)).toBe(true);
  });
});
