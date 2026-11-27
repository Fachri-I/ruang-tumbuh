import type {
  CreateRegistrationRequest,
  StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";
import { apiFetch, type ApiMeta } from "@/lib/api/client";
import type {
  RegistrationCounts,
  StudentRegistration,
  TicketDetail,
} from "@/lib/types/contracts";

/** Ukuran halaman daftar pendaftaran (A-16: bawaan 20, maksimum 50). */
export const REGISTRATION_PAGE_SIZE = 20;

export interface RegistrationListQuery {
  status?: StudentRegistrationFilter;
  eventId?: string;
  page?: number;
  pageSize?: number;
}

export interface RegistrationListResult {
  data: StudentRegistration[];
  meta: ApiMeta;
}

const COUNT_KEYS = [
  "all",
  "PENDING",
  "REGISTERED",
  "REJECTED",
  "CANCELLED",
] as const satisfies ReadonlyArray<keyof RegistrationCounts>;

/**
 * `meta.counts` A-16 dipakai tab P-08. Respons tanpa `counts` yang lengkap
 * (mis. proxy lama) dianggap tidak tersedia agar tab tidak menampilkan angka
 * palsu.
 */
export function readRegistrationCounts(
  meta: ApiMeta,
): RegistrationCounts | null {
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
 * A-16: pendaftaran milik pemanggil, urut `registration_date DESC`. Di P-02
 * dipanggil dengan `eventId` untuk mengambil satu pendaftaran pada acara itu.
 */
export async function getMyRegistrations(
  query: RegistrationListQuery = {},
): Promise<RegistrationListResult> {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? REGISTRATION_PAGE_SIZE;
  const { data, meta } = await apiFetch<StudentRegistration[]>(
    "/student/registrations",
    {
      query: {
        status: query.status,
        eventId: query.eventId,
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
 * A-15: mendaftar atau mendaftar lagi (F-14) pada satu acara. `status`
 * respons `REGISTERED` (tanpa seleksi) atau `PENDING` (dengan seleksi).
 */
export async function registerForEvent(
  eventId: string,
  input: CreateRegistrationRequest = {},
): Promise<StudentRegistration> {
  const { data } = await apiFetch<StudentRegistration>(
    `/events/${eventId}/registrations`,
    { method: "POST", body: input },
  );

  return data;
}

/** A-18: membatalkan pendaftaran `PENDING`/`REGISTERED` menjadi `CANCELLED`. */
export async function cancelRegistration(
  registrationId: string,
): Promise<StudentRegistration> {
  const { data } = await apiFetch<StudentRegistration>(
    `/student/registrations/${registrationId}/cancel`,
    { method: "POST" },
  );

  return data;
}

/**
 * A-17: satu pendaftaran milik pemanggil beserta `student` dan `ticket`.
 * `404` untuk ID tak dikenal maupun milik mahasiswa lain (D-14).
 */
export async function getTicket(registrationId: string): Promise<TicketDetail> {
  const { data } = await apiFetch<TicketDetail>(
    `/student/registrations/${registrationId}`,
  );

  return data;
}
