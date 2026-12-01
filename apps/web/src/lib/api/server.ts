import { cookies } from "next/headers";
import { getServerEnv, getProxyEnv } from "@/lib/env";
import { toQueryString, type ApiResponse, type QueryValue } from "./client";
import { toApiError } from "./errors";

export interface ServerFetchOptions {
  query?: Record<string, QueryValue>;
  /** Teruskan cookie request masuk (layout guard, halaman terproteksi). */
  withCookies?: boolean;
  /** ISR: umur cache detik (default 60, FRONTEND 6.4). */
  revalidate?: number;
  tags?: string[];
  /**
   * Panggil rute `/admin/*`. `x-forwarded-host` diisi host admin agar API
   * (yang mempercayai proxy loopback) memilih kerangka host admin.
   * Origin header diisi admin origin untuk lolos OriginGuard (S-02).
   */
  admin?: boolean;
}

/**
 * FRONTEND 7.1: `fetch` sisi server ke API internal. Halaman publik tidak
 * meneruskan cookie supaya respons dapat di-cache; halaman terproteksi
 * meneruskan cookie dan memakai `no-store`.
 */
export async function serverFetch<T>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<ApiResponse<T>> {
  const env = getServerEnv();
  const proxyEnv = getProxyEnv();
  const headers: Record<string, string> = { Accept: "application/json" };

  if (options.withCookies) {
    headers.cookie = (await cookies()).toString();
  }

  if (options.admin) {
    // x-forwarded-host for local/dev loopback proxy compatibility
    headers["x-forwarded-host"] = env.ADMIN_HOST;
    // x-rt-host for Railway/production (Railway rewrites x-forwarded-host)
    headers["x-rt-host"] = env.ADMIN_HOST;
    // OriginGuard requires Origin header for all admin requests (CSRF protection S-02)
    // Use admin origin, not web URL
    const adminOrigin = proxyEnv.ADMIN_ORIGIN ?? `http://${env.ADMIN_HOST}:3002`;
    headers.origin = adminOrigin;
  }

  const response = await fetch(
    `${env.API_INTERNAL_URL}/api/v1${path}${toQueryString(options.query)}`,
    {
      headers,
      ...(options.withCookies
        ? { cache: "no-store" as const }
        : {
            next: {
              revalidate: options.revalidate ?? 60,
              tags: options.tags,
            },
          }),
    },
  );

  if (!response.ok) {
    throw await toApiError(response);
  }

  return (await response.json()) as ApiResponse<T>;
}
