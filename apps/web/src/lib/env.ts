import { z } from "zod";

/**
 * Variabel lingkungan sisi server. Hanya diimpor Server Component, layout
 * guard, dan route handler; nilai rahasia tidak pernah masuk bundel klien.
 */
const ServerEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  /** Alamat API internal (dev: `http://localhost:4000`). */
  API_INTERNAL_URL: z.string().url().default("http://localhost:4000"),
  /** Host admin; dipakai `serverFetch` agar API melayani rute `/admin/*`. */
  ADMIN_HOST: z.string().min(1).default("admin.localhost"),
  /** URL publik web; dasar `metadataBase`, sitemap, dan robots (FRONTEND 10.2). */
  WEB_URL: z.string().url().default("http://localhost:3002"),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

let cached: ServerEnv | null = null;

/**
 * Validasi env saat pertama dipakai (bukan saat modul dievaluasi) supaya
 * `next build` dan uji unit tidak gagal karena env yang belum diisi.
 */
export function getServerEnv(): ServerEnv {
  cached ??= ServerEnvSchema.parse({
    NODE_ENV: process.env.NODE_ENV,
    API_INTERNAL_URL: process.env.API_INTERNAL_URL,
    ADMIN_HOST: process.env.ADMIN_HOST,
    WEB_URL: process.env.WEB_URL,
  });

  return cached;
}

/** Dipakai uji unit untuk memuat ulang env setelah `vi.stubEnv`. */
export function resetServerEnvCache(): void {
  cached = null;
}

/**
 * Env yang dibaca `proxy.ts` (pemisah host dan guard kasar). Nama cookie
 * mengikuti API: `__Host-rt_session`/`__Host-rt_admin` di produksi dan
 * `rt_session`/`rt_admin` di lokal (S-06).
 */
const ProxyEnvSchema = z.object({
  ADMIN_HOST: z.string().min(1).default("admin.localhost"),
  ADMIN_ORIGIN: z.string().url().optional(),
  COOKIE_NAME_PUBLIC: z.string().min(1).default("rt_session"),
  COOKIE_NAME_ADMIN: z.string().min(1).default("rt_admin"),
  MAINTENANCE_MODE: z
    .enum(["0", "1"])
    .default("0")
    .transform((value) => value === "1"),
});

export type ProxyEnv = z.infer<typeof ProxyEnvSchema>;

let cachedProxy: ProxyEnv | null = null;

export function getProxyEnv(): ProxyEnv {
  cachedProxy ??= ProxyEnvSchema.parse({
    ADMIN_HOST: process.env.ADMIN_HOST,
    ADMIN_ORIGIN: process.env.ADMIN_ORIGIN,
    COOKIE_NAME_PUBLIC: process.env.COOKIE_NAME_PUBLIC,
    COOKIE_NAME_ADMIN: process.env.COOKIE_NAME_ADMIN,
    MAINTENANCE_MODE: process.env.MAINTENANCE_MODE,
  });

  return cachedProxy;
}

export function resetProxyEnvCache(): void {
  cachedProxy = null;
}
