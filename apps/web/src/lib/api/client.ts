import type { PaginationMeta } from "@ruang-tumbuh/shared";
import { ApiError, toApiError } from "./errors";

export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | null | undefined;

export type QueryRecord = Record<string, QueryValue>;

/** Meta paginasi ditambah field khusus endpoint (mis. `counts` pada A-38). */
export type ApiMeta = PaginationMeta & Record<string, unknown>;

export interface ApiResponse<T> {
  data: T;
  meta?: ApiMeta;
}

export interface ApiFetchOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: QueryRecord;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Jika true, tambahkan x-forwarded-host untuk route admin (HostGuard). */
  admin?: boolean;
}

const API_PREFIX = "/api/v1";

/**
 * Basis URL hanya diisi pada uji unit/Node; di browser `""` membuat request
 * relatif ke origin web sehingga cookie `HttpOnly` ikut terkirim.
 */
function apiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
}

function isLocalLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

/** Host admin untuk header x-forwarded-host / x-rt-host (client-side). */
function adminHostHeader(): string {
  if (process.env.NEXT_PUBLIC_ADMIN_HOST) {
    return process.env.NEXT_PUBLIC_ADMIN_HOST;
  }
  if (typeof window !== "undefined" && !isLocalLoopback(window.location.hostname)) {
    return window.location.hostname;
  }
  return "admin.localhost";
}

/** Origin admin untuk OriginGuard CSRF (client-side). */
function adminOriginHeader(): string {
  if (process.env.NEXT_PUBLIC_ADMIN_ORIGIN) {
    return process.env.NEXT_PUBLIC_ADMIN_ORIGIN;
  }
  if (typeof window !== "undefined") {
    if (!isLocalLoopback(window.location.hostname)) {
      return window.location.origin;
    }
    const port = window.location.port ? `:${window.location.port}` : "";
    return `http://admin.localhost${port}`;
  }
  return "http://admin.localhost:3002";
}

export function toQueryString(query?: QueryRecord): string {
  if (!query) return "";

  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }

  const serialized = params.toString();

  return serialized ? `?${serialized}` : "";
}

export function apiUrl(path: string, query?: QueryRecord): string {
  return `${apiBaseUrl()}${API_PREFIX}${path}${toQueryString(query)}`;
}

/**
 * FRONTEND 7.1: klien browser. Selalu mengirim cookie same-origin, tidak
 * memakai cache HTTP, dan mengubah amplop galat menjadi `ApiError`.
 */
/**
 * Origin yang dikirim ke API untuk memenuhi `OriginGuard` (CSRF, S-02).
 * Saat request lewat Next.js proxy (same-origin), browser tidak otomatis
 * menyertakan header `Origin`, jadi kami sertakan secara manual.
 */
function originHeader(): string {
  if (process.env.NEXT_PUBLIC_WEB_ORIGIN) {
    return process.env.NEXT_PUBLIC_WEB_ORIGIN;
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "http://localhost:3002";
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<ApiResponse<T>> {
  const method = options.method ?? "GET";
  const hasBody = options.body !== undefined;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
    // OriginGuard butuh Origin header untuk non-GET (CSRF protection, S-02)
    ...(method !== "GET"
      ? options.admin
        ? { Origin: adminOriginHeader() }
        : { Origin: originHeader() }
      : {}),
    // HostGuard butuh x-forwarded-host untuk route admin (A-35, A-37)
    // x-rt-host dedicated header untuk Railway/production (Railway menulis ulang x-forwarded-host)
    ...(options.admin
      ? {
          "x-forwarded-host": adminHostHeader(),
          "x-rt-host": adminHostHeader(),
        }
      : {}),
    ...options.headers,
  };

  const response = await fetch(apiUrl(path, options.query), {
    method,
    credentials: "same-origin",
    headers,
    body: hasBody ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
    cache: "no-store",
  });

  if (response.status === 204) {
    return { data: undefined as unknown as T };
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  const body = (await response
    .json()
    .catch(() => null)) as ApiResponse<T> | null;

  if (!body) {
    throw new ApiError(
      response.status,
      "INTERNAL_ERROR",
      "Respons server tidak dapat dibaca.",
    );
  }

  return body;
}
