import type {
  ExportFormat,
  RejectRegistrantRequest,
  StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";
import { apiFetch, apiUrl, type ApiMeta } from "@/lib/api/client";
import { toApiError } from "@/lib/api/errors";
import type {
  Registrant,
  RegistrantCounts,
  RegistrantEventMeta,
} from "@/lib/types/contracts";

/** Ukuran halaman daftar pendaftar P-14 (A-31: bawaan 20, maksimum 50). */
export const REGISTRANT_PAGE_SIZE = 20;

export interface RegistrantListQuery {
  status?: StudentRegistrationFilter;
  page?: number;
  pageSize?: number;
}

export interface RegistrantListResult {
  data: Registrant[];
  meta: ApiMeta;
}

const COUNT_KEYS = [
  "all",
  "PENDING",
  "REGISTERED",
  "REJECTED",
  "CANCELLED",
] as const satisfies ReadonlyArray<keyof RegistrantCounts>;

/**
 * `meta.counts` A-31 dipakai tab P-14. Respons tanpa `counts` yang lengkap
 * (mis. proxy lama) dianggap tidak tersedia agar tab tidak menampilkan angka
 * palsu.
 */
export function readRegistrantCounts(meta: ApiMeta): RegistrantCounts | null {
  const value = meta.counts;

  if (!value || typeof value !== "object") return null;

  const counts = value as Record<string, unknown>;

  if (COUNT_KEYS.some((key) => typeof counts[key] !== "number")) {
    return null;
  }

  return {
    all: counts.all as number,
    PENDING: counts.PENDING as number,
    REGISTERED: counts.REGISTERED as number,
    REJECTED: counts.REJECTED as number,
    CANCELLED: counts.CANCELLED as number,
  };
}

/**
 * `meta.event` A-31: judul, status, kuota, dan skema form untuk kartu
 * ringkasan serta label jawaban. Bentuk yang tidak lengkap diabaikan agar
 * halaman tidak menampilkan data setengah jadi.
 */
export function readRegistrantEvent(meta: ApiMeta): RegistrantEventMeta | null {
  const value = meta.event;

  if (!value || typeof value !== "object") return null;

  const event = value as Record<string, unknown>;

  if (
    typeof event.id !== "string" ||
    typeof event.title !== "string" ||
    typeof event.requiresSelection !== "boolean" ||
    (event.maxQuota !== null && typeof event.maxQuota !== "number") ||
    typeof event.currentRegistered !== "number" ||
    typeof event.status !== "string" ||
    typeof event.displayStatus !== "string" ||
    !Array.isArray(event.dynamicFormSchema)
  ) {
    return null;
  }

  return event as unknown as RegistrantEventMeta;
}

/**
 * A-31: pendaftar satu acara milik penyelenggara. `404` juga dipakai untuk
 * acara yang bukan milik pemanggil (D-14).
 */
export async function getRegistrants(
  eventId: string,
  query: RegistrantListQuery = {},
): Promise<RegistrantListResult> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? REGISTRANT_PAGE_SIZE;
  const { data, meta } = await apiFetch<Registrant[]>(
    `/organizer/events/${eventId}/registrations`,
    {
      query: {
        status: query.status,
        page,
        pageSize,
      },
    },
  );

  return {
    data,
    meta: meta ?? {
      page,
      pageSize,
      totalItems: data.length,
      totalPages: 1,
    },
  };
}

/**
 * A-32: menerima pendaftar `PENDING` pada acara dengan seleksi. Galat yang
 * mungkin: `409 SELECTION_NOT_ENABLED`, `REGISTRATION_NOT_PENDING`,
 * `QUOTA_FULL`, `EVENT_CANCELLED`, dan `EVENT_ENDED`.
 */
export async function acceptRegistrant(
  eventId: string,
  registrationId: string,
): Promise<Registrant> {
  const { data } = await apiFetch<Registrant>(
    `/organizer/events/${eventId}/registrations/${registrationId}/accept`,
    { method: "POST" },
  );

  return data;
}

/** A-33: menolak pendaftar `PENDING`; catatan opsional maksimal 1.000 karakter. */
export async function rejectRegistrant(
  eventId: string,
  registrationId: string,
  input: RejectRegistrantRequest = {},
): Promise<Registrant> {
  const { data } = await apiFetch<Registrant>(
    `/organizer/events/${eventId}/registrations/${registrationId}/reject`,
    { method: "POST", body: input },
  );

  return data;
}

/**
 * A-34: mengunduh berkas pendaftar. Respons berupa berkas (bukan JSON),
 * sehingga `apiFetch` tidak dipakai. Nama berkas diambil dari
 * `Content-Disposition`; galat `429 RATE_LIMITED` naik sebagai `ApiError`
 * beserta `retryAfter`.
 */
export async function downloadRegistrantExport(
  eventId: string,
  format: ExportFormat,
  status?: StudentRegistrationFilter,
): Promise<{ filename: string }> {
  const response = await fetch(
    apiUrl(`/organizer/events/${eventId}/registrations/export`, {
      format,
      status,
    }),
    { credentials: "same-origin", cache: "no-store" },
  );

  if (!response.ok) {
    throw await toApiError(response);
  }

  const blob = await response.blob();
  const filename =
    /filename="([^"]+)"/.exec(
      response.headers.get("Content-Disposition") ?? "",
    )?.[1] ?? `pendaftar.${format}`;

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);

  return { filename };
}
