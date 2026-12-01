import path from "node:path";
import { fileURLToPath } from "node:url";
import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

/**
 * Root workspace dipakai Turbopack agar `@ruang-tumbuh/shared` (workspace)
 * dapat di-resolve dari `apps/web` tanpa keluar dari batas proyek.
 */
const workspaceRoot = path.resolve(
  fileURLToPath(new URL("../..", import.meta.url)),
);

const webAppDir = fileURLToPath(new URL(".", import.meta.url));

const apiInternalUrl = (
  process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000"
).replace(/\/+$/, "");

/** Host admin tanpa port; `has` pada `headers()` juga membuang port request. */
const adminHost = (process.env.ADMIN_HOST ?? "admin.localhost").split(":")[0]!;

function storageOrigin(): string | null {
  const value = process.env.STORAGE_PUBLIC_BASE_URL ?? "http://localhost:9000";

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * FRONTEND 7.1: web dan API satu situs. Rewrite Next meneruskan
 * `x-forwarded-host` berisi Host asli, dan API mempercayai proxy loopback
 * (`TRUSTED_PROXIES`) sehingga host publik/admin tetap terbedakan.
 */
const rewrites: NonNullable<NextConfig["rewrites"]> = async () => [
  {
    source: "/api/v1/:path*",
    destination: `${apiInternalUrl}/api/v1/:path*`,
  },
];

/**
 * S-19/S-22: header keamanan untuk kedua host, HSTS hanya produksi, dan
 * `X-Robots-Tag` pada host admin (FRONTEND 10.2).
 */
const headers: NonNullable<NextConfig["headers"]> = async () => [
  {
    source: "/:path*",
    headers: buildSecurityHeaders({
      isProduction: process.env.NODE_ENV === "production",
      storageOrigin: storageOrigin(),
      cspReportUri: process.env.CSP_REPORT_URI,
    }),
  },
  {
    // S-05: halaman yang membaca token tidak boleh membocorkannya lewat Referer.
    source: "/verify-email",
    headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
  },
  {
    // P-07 memakai token reset dengan aturan yang sama (S-05).
    source: "/reset-password",
    headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
  },
  {
    source: "/:path*",
    has: [{ type: "host", value: adminHost }],
    headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
  },
  {
    // Service worker harus selalu diperiksa ulang agar pembaruan cepat terdeteksi.
    source: "/sw.js",
    headers: [
      {
        key: "Cache-Control",
        value: "no-cache, no-store, must-revalidate",
      },
      {
        key: "Content-Type",
        value: "application/javascript; charset=utf-8",
      },
    ],
  },
];

function storageRemotePattern():
  | NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number]
  | null {
  const value = process.env.STORAGE_PUBLIC_BASE_URL ?? "http://localhost:9000";

  try {
    const url = new URL(value);

    return {
      protocol: url.protocol === "https:" ? "https" : "http",
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname: "/**",
    };
  } catch {
    return null;
  }
}

const remotePattern = storageRemotePattern();

/**
 * Serwist hanya berjalan pada build webpack (`next build --webpack`). Dev
 * memakai Turbopack dan service worker dinonaktifkan. Registrasi dilakukan
 * manual oleh `PwaRegistrar` agar host admin tidak pernah memasang SW.
 * Revisi `/~offline` memakai UUID karena repositori belum memiliki commit.
 */
const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  register: false,
  disable: process.env.NODE_ENV !== "production",
  additionalPrecacheEntries: [
    { url: "/~offline", revision: crypto.randomUUID() },
  ],
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: "standalone",
  turbopack: { root: workspaceRoot },
  rewrites,
  headers,
  images: {
    localPatterns: [
      {
        pathname: "/**",
        search: "*",
      },
      {
        pathname: "/**",
      },
    ],
    remotePatterns: remotePattern ? [remotePattern] : [],
    dangerouslyAllowLocalIP: true,
  },
  /**
   * `msw/browser` hanya diekspor untuk kondisi `browser`; kompilasi server
   * webpack tetap menelusuri `import()` dinamis di `mock-provider`. Alias ke
   * modul kosong pada server agar build webpack (Serwist) tidak gagal.
   * Path aliases untuk `@/` dan `@ruang-tumbuh/*` workspace packages.
   */
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      "@": path.resolve(webAppDir, "src"),
      // Use built dist for production, source for dev (Turbopack handles workspace)
      "@ruang-tumbuh/shared": path.resolve(workspaceRoot, "packages/shared/dist"),
      "@ruang-tumbuh/db": path.resolve(workspaceRoot, "packages/db/src"),
      "@ruang-tumbuh/email-templates": path.resolve(workspaceRoot, "packages/email-templates/src"),
    };
    if (isServer) {
      config.resolve.alias["msw/browser"] = false;
    }

    return config;
  },
};

export default withSerwist(nextConfig);
