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
}

const API_PREFIX = "/api/v1";

/**
 * Basis URL hanya diisi pada uji unit/Node; di browser `""` membuat request
 * relatif ke origin web sehingga cookie `HttpOnly` ikut terkirim.
 */
function apiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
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
export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<ApiResponse<T>> {
  const method = options.method ?? "GET";
  const hasBody = options.body !== undefined;

  const response = await fetch(apiUrl(path, options.query), {
    method,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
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
