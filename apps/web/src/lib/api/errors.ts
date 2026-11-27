import type { ApiErrorResponse } from "@ruang-tumbuh/shared";

export type FieldDetail = {
  field?: string;
  /**
   * Detail `422` selalu memuat kode. Sebagian galat domain (mis. `409
   * EMAIL_TAKEN`) hanya mengirim `field` dan `message`, sehingga kode
   * opsional di tipe ini; `applyServerErrors` memakai kode galat utama.
   */
  code?: string;
  message: string;
};

/**
 * Galat API dengan amplop `{ error: { code, message, details, requestId } }`
 * (DESIGN_PLAN 3.8.1). `requestId` ditampilkan `ErrorState` agar pengguna
 * dapat melaporkan insiden; `retryAfter` diisi dari header `Retry-After`.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldDetail[];
  readonly requestId?: string;
  readonly retryAfter?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    details: FieldDetail[] = [],
    requestId?: string,
    retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
    this.retryAfter = retryAfter;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);

  const date = Date.parse(value);
  if (Number.isNaN(date)) return undefined;

  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

/**
 * Mengubah respons galat menjadi `ApiError`. Amplop yang tidak terbaca tetap
 * menghasilkan galat yang aman ditampilkan (`INTERNAL_ERROR`).
 */
export async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response
    .json()
    .catch(() => null)) as ApiErrorResponse | null;
  const error = body?.error;

  return new ApiError(
    response.status,
    error?.code ?? "INTERNAL_ERROR",
    error?.message ?? "Terjadi kesalahan. Coba lagi.",
    error?.details ?? [],
    error?.requestId,
    parseRetryAfter(response.headers.get("Retry-After")),
  );
}
