import { HttpResponse, http } from "msw";

const mockStorageFiles = new Map<string, { body: ArrayBuffer; contentType: string }>();
import {
  EVENT_CATEGORY,
  ORGANIZER_EVENT_TABS,
  STUDENT_REGISTRATION_FILTERS,
  UPLOAD_LIMITS,
  buildResponsesSchema,
  deriveDisplayStatus,
  tabCondition,
  type OrganizerEventTab,
  type StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";
import {
  ADMIN_ACCOUNT,
  CATALOG,
  EVENT_DETAILS,
  FORGOT_PASSWORD_MESSAGE,
  MOCK_PASSWORD,
  MOCK_REGISTRATION_ID,
  MOCK_RESET_TOKEN,
  MOCK_STUDENT_NIM,
  MOCK_VERIFY_ORGANIZER_TOKEN,
  MOCK_VERIFY_TOKEN,
  ORGANIZER_ACCOUNT,
  ORGANIZER_PROFILE,
  ORGANIZER_VERIFICATION,
  PENDING_ORGANIZER_ACCOUNT,
  PENDING_ORGANIZER_VERIFICATION,
  RATE_LIMITED_EMAIL,
  RESEND_VERIFICATION_MESSAGE,
  STUDENT_ACCOUNT,
  STUDENT_PROFILE,
  dailySignupsFor,
  listMockAdminVerifications,
  mockTicketCode,
  organizerEventFixture,
  type AccountFixture,
  type AdminVerificationFixture,
  type EventDetailFixture,
  type OrganizerEventFixture,
  type OrganizerProfileFixture,
  type OrganizerVerificationFixture,
  type RegistrantFixture,
  type StudentRegistrationFixture,
  type StudentProfileFixture,
  type TicketDetailFixture,
  type VerificationSubmissionFixture,
} from "./fixtures";
import { REGISTRATION_STATUS_LABELS } from "../lib/format/status-labels";

/**
 * Handler MSW dari kontrak DESIGN_PLAN 3.8. Amplop sukses `{ data }` /
 * `{ data, meta }`, galat `{ error: { code, message, details, requestId } }`.
 */

// Helper functions for JWT token creation (used by both regular and admin login)
function toBase64Url(value: unknown): string {
  return Buffer.from(JSON.stringify(value))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function makeToken(payload: unknown): string {
  return `${toBase64Url({ alg: "HS256", typ: "JWT" })}.${toBase64Url(payload)}.signature`;
}

const API = "*/api/v1";

interface DetailFixture {
  field?: string;
  /** Backend boleh mengosongkan `code` pada 409 `EMAIL_TAKEN`. */
  code?: string;
  message: string;
}

function jsonError(
  status: number,
  code: string,
  message: string,
  details?: DetailFixture[],
  headers?: Record<string, string>,
) {
  return HttpResponse.json(
    {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
        requestId: "mock-request",
      },
    },
    { status, headers },
  );
}

function positiveInt(value: string | null, fallback: number): number {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Pendaftaran tiruan untuk pratinjau dan uji A-15/A-16/A-18. State ini hanya
 * hidup di proses uji; `resetMockRegistrations` dipanggil di `afterEach`.
 */
let registrations: StudentRegistrationFixture[] = [];

/** Detail acara pengganti untuk menguji state kartu P-02 tertentu. */
let eventDetailOverrides: EventDetailFixture[] = [];

/** Profil mahasiswa tiruan untuk A-13/A-14. */
let studentProfile: StudentProfileFixture = { ...STUDENT_PROFILE };

export function resetMockStudentProfile(): void {
  studentProfile = { ...STUDENT_PROFILE };
}

export function seedMockStudentProfile(
  profile: Partial<StudentProfileFixture>,
): void {
  studentProfile = { ...studentProfile, ...profile };
}

/** A-20: state verifikasi tiruan; disalin dalam agar fixture tidak berubah. */
let organizerVerification: OrganizerVerificationFixture = cloneVerification(
  ORGANIZER_VERIFICATION,
);

function cloneVerification(
  value: OrganizerVerificationFixture,
): OrganizerVerificationFixture {
  return JSON.parse(JSON.stringify(value)) as OrganizerVerificationFixture;
}

export function resetMockVerification(): void {
  organizerVerification = cloneVerification(ORGANIZER_VERIFICATION);
}

export function seedMockVerification(
  overrides: Partial<OrganizerVerificationFixture>,
): void {
  organizerVerification = { ...organizerVerification, ...overrides };
}

/** A-19: profil penyelenggara tiruan; direset di `afterEach` uji terkait. */
let organizerProfile: OrganizerProfileFixture = { ...ORGANIZER_PROFILE };

export function resetMockOrganizerProfile(): void {
  organizerProfile = { ...ORGANIZER_PROFILE };
}

export function seedMockOrganizerProfile(
  overrides: Partial<OrganizerProfileFixture>,
): void {
  organizerProfile = { ...organizerProfile, ...overrides };
}

export function resetMockRegistrations(): void {
  registrations = [];
}

export function seedMockRegistration(
  registration: StudentRegistrationFixture,
): void {
  registrations = [
    registration,
    ...registrations.filter((item) => item.event.id !== registration.event.id),
  ];
}

export function resetMockEventDetails(): void {
  eventDetailOverrides = [];
}

export function seedMockEventDetail(detail: EventDetailFixture): void {
  eventDetailOverrides = [
    detail,
    ...eventDetailOverrides.filter((item) => item.id !== detail.id),
  ];
}

function findEventDetail(eventId: string): EventDetailFixture | undefined {
  return (
    eventDetailOverrides.find((item) => item.id === eventId) ??
    EVENT_DETAILS.find((item) => item.id === eventId)
  );
}

/**
 * Acara penyelenggara tiruan untuk A-25 sampai A-28. Reset mengembalikan satu
 * draf contoh agar uji edit cukup memakai id tetap.
 */
let organizerEvents: OrganizerEventFixture[] = [organizerEventFixture()];

export function resetMockOrganizerEvents(): void {
  organizerEvents = [organizerEventFixture()];
}

/** Mengosongkan state agar uji keadaan kosong P-12 tidak memakai draf bawaan. */
export function clearMockOrganizerEvents(): void {
  organizerEvents = [];
}

export function seedMockOrganizerEvent(event: OrganizerEventFixture): void {
  organizerEvents = [
    event,
    ...organizerEvents.filter((item) => item.id !== event.id),
  ];
}

export function getMockOrganizerEvents(): readonly OrganizerEventFixture[] {
  return organizerEvents;
}

/**
 * A-31 sampai A-34: pendaftar per acara. Dipisah dari `registrations` (sisi
 * mahasiswa) agar keputusan seleksi tidak mengubah state P-08.
 */
interface StoredRegistrant {
  eventId: string;
  registrant: RegistrantFixture;
}

let organizerRegistrants: StoredRegistrant[] = [];

export function resetMockRegistrants(): void {
  organizerRegistrants = [];
}

export function seedMockRegistrant(
  eventId: string,
  registrant: RegistrantFixture,
): void {
  organizerRegistrants = [
    { eventId, registrant },
    ...organizerRegistrants.filter(
      (item) =>
        !(item.eventId === eventId && item.registrant.id === registrant.id),
    ),
  ];
}

export function getMockRegistrants(
  eventId?: string,
): readonly StoredRegistrant[] {
  return eventId
    ? organizerRegistrants.filter((item) => item.eventId === eventId)
    : organizerRegistrants;
}

/** Baris A-24: hanya field `OrganizerEventListItem` yang dikirim. */
function organizerEventRow(event: OrganizerEventFixture, now: Date) {
  return {
    id: event.id,
    title: event.title,
    category: event.category,
    posterUrl: event.posterUrl,
    requiresSelection: event.requiresSelection,
    eventDate: event.eventDate,
    registrationDeadline: event.registrationDeadline,
    maxQuota: event.maxQuota,
    currentRegistered: event.currentRegistered,
    pendingCount: event.pendingCount,
    status: event.status,
    displayStatus: deriveDisplayStatus(event, now),
    updatedAt: event.updatedAt,
  };
}

function parseOrganizerTab(
  value: string | null,
): OrganizerEventTab | undefined {
  return value && (ORGANIZER_EVENT_TABS as readonly string[]).includes(value)
    ? (value as OrganizerEventTab)
    : undefined;
}

interface EventRequestBody {
  title?: unknown;
  category?: unknown;
  location?: unknown;
  description?: unknown;
  posterKey?: unknown;
  eventDate?: unknown;
  registrationDeadline?: unknown;
  maxQuota?: unknown;
  requiresSelection?: unknown;
  dynamicFormSchema?: unknown;
}

function parseDateValue(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/**
 * Validasi body A-25/A-27 seperti skema bersama. Detail memakai `field` yang
 * sama dengan `FIELD_STEP` agar wizard dapat memetakan langkah.
 */
function validateEventBody(
  body: EventRequestBody,
  options: { requireTitle: boolean },
): DetailFixture[] {
  const details: DetailFixture[] = [];

  if (options.requireTitle || body.title !== undefined) {
    const title = optionalString(body.title);

    if (title === null) {
      details.push({
        field: "title",
        code: "too_small",
        message: "Judul wajib diisi",
      });
    } else if (title.length > 255) {
      details.push({
        field: "title",
        code: "too_big",
        message: "Judul maksimal 255 karakter",
      });
    }
  }

  if (
    body.category !== undefined &&
    body.category !== null &&
    !(EVENT_CATEGORY as readonly unknown[]).includes(body.category)
  ) {
    details.push({
      field: "category",
      code: "invalid_enum_value",
      message: "Kategori acara tidak dikenal",
    });
  }

  if (body.location !== undefined && body.location !== null) {
    const location = optionalString(body.location);

    if (location === null) {
      details.push({
        field: "location",
        code: "too_small",
        message: "Lokasi tidak boleh kosong",
      });
    } else if (location.length > 255) {
      details.push({
        field: "location",
        code: "too_big",
        message: "Lokasi maksimal 255 karakter",
      });
    }
  }

  if (body.description !== undefined && body.description !== null) {
    if (
      typeof body.description !== "string" ||
      body.description.length > 10000
    ) {
      details.push({
        field: "description",
        code: "too_big",
        message: "Deskripsi maksimal 10.000 karakter",
      });
    }
  }

  if (body.maxQuota !== undefined && body.maxQuota !== null) {
    const quota = Number(body.maxQuota);

    if (!Number.isInteger(quota) || quota < 1) {
      details.push({
        field: "maxQuota",
        code: "invalid_type",
        message: "Kuota minimal 1 orang",
      });
    }
  }

  const eventDate = parseDateValue(body.eventDate);
  const deadline = parseDateValue(body.registrationDeadline);

  if (body.eventDate != null && eventDate === null) {
    details.push({
      field: "eventDate",
      code: "invalid_date",
      message: "Tanggal acara tidak valid",
    });
  }

  if (body.registrationDeadline != null && deadline === null) {
    details.push({
      field: "registrationDeadline",
      code: "invalid_date",
      message: "Batas pendaftaran tidak valid",
    });
  }

  if (eventDate && deadline && deadline.getTime() > eventDate.getTime()) {
    details.push({
      field: "registrationDeadline",
      code: "DEADLINE_AFTER_EVENT",
      message: "Batas pendaftaran tidak boleh melewati tanggal acara.",
    });
  }

  if (body.dynamicFormSchema !== undefined) {
    if (
      !Array.isArray(body.dynamicFormSchema) ||
      body.dynamicFormSchema.length > 10
    ) {
      details.push({
        field: "dynamicFormSchema",
        code: "too_big",
        message: "Maksimal 10 pertanyaan",
      });
    }
  }

  return details;
}

function applyEventBody(
  event: OrganizerEventFixture,
  body: EventRequestBody,
): OrganizerEventFixture {
  const next: OrganizerEventFixture = { ...event };

  if (body.title !== undefined) next.title = optionalString(body.title) ?? "";
  if (body.category !== undefined) {
    next.category = body.category as OrganizerEventFixture["category"];
  }
  if (body.location !== undefined)
    next.location = optionalString(body.location);
  if (body.description !== undefined) {
    next.description = optionalString(body.description);
  }
  if (body.posterKey !== undefined) {
    next.posterKey = optionalString(body.posterKey);
    next.posterUrl = next.posterKey
      ? `/api/mock-storage/${next.posterKey}`
      : null;
  }
  if (body.eventDate !== undefined) {
    next.eventDate = parseDateValue(body.eventDate)?.toISOString() ?? null;
  }
  if (body.registrationDeadline !== undefined) {
    next.registrationDeadline =
      parseDateValue(body.registrationDeadline)?.toISOString() ?? null;
  }
  if (body.maxQuota !== undefined) {
    next.maxQuota = body.maxQuota === null ? null : Number(body.maxQuota);
  }
  if (body.requiresSelection !== undefined) {
    next.requiresSelection = body.requiresSelection === true;
  }
  if (body.dynamicFormSchema !== undefined) {
    next.dynamicFormSchema =
      body.dynamicFormSchema as OrganizerEventFixture["dynamicFormSchema"];
  }

  next.updatedAt = new Date().toISOString();

  return next;
}

/** Label status pendaftar untuk berkas ekspor A-34. */
function registrantStatusLabel(
  status: RegistrantFixture["status"],
  requiresSelection: boolean,
): string {
  if (status === "REGISTERED") {
    return requiresSelection ? "Diterima" : "Terdaftar";
  }

  return REGISTRATION_STATUS_LABELS[status];
}

/** Jawaban form dinamis untuk sel ekspor; `null` menjadi sel kosong. */
function exportAnswer(
  value: string | number | boolean | null | undefined,
): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";

  return String(value);
}

/**
 * Sel CSV: awalan `'` mencegah formula injection, lalu kutip bila memuat
 * pemisah, kutip, atau baris baru (DESIGN_PLAN A-34).
 */
function csvCell(value: string): string {
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

  return /[",\r\n]/.test(guarded)
    ? `"${guarded.replace(/"/g, '""')}"`
    : guarded;
}

/** `yyyy-mm-dd hh:mm` pada WIB (UTC+7) untuk kolom "Tanggal Daftar (WIB)". */
function wibTimestamp(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (part: number) => String(part).padStart(2, "0");

  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(
    shifted.getUTCDate(),
  )} ${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
}

/** `yyyymmdd` WIB untuk nama berkas ekspor. */
function wibDateStamp(now: Date): string {
  const shifted = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const pad = (part: number) => String(part).padStart(2, "0");

  return `${shifted.getUTCFullYear()}${pad(shifted.getUTCMonth() + 1)}${pad(
    shifted.getUTCDate(),
  )}`;
}

/** Judul acara menjadi bagian nama berkas: huruf kecil dan tanda hubung. */
function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

  return slug.length > 0 ? slug : "acara";
}

/** A-39: objek detail yang juga dipakai A-41 setelah status diperbarui. */
function adminVerificationDetail(fixture: AdminVerificationFixture) {
  return {
    id: fixture.id,
    status: fixture.status,
    notes: fixture.notes,
    createdAt: fixture.createdAt,
    reviewedAt: fixture.reviewedAt,
    documents: fixture.documents,
    reviewedBy: fixture.reviewedBy,
    organization: fixture.organization,
    history: fixture.history,
  };
}

export const handlers = [
  http.get(`${API}/health`, () =>
    HttpResponse.json({ data: { status: "ok" } }),
  ),

  http.get(`${API}/events`, ({ request }) => {
    const url = new URL(request.url);
    const page = positiveInt(url.searchParams.get("page"), 1);
    const pageSize = Math.min(
      24,
      positiveInt(url.searchParams.get("pageSize"), 12),
    );
    const start = (page - 1) * pageSize;

    return HttpResponse.json({
      data: CATALOG.slice(start, start + pageSize),
      meta: {
        page,
        pageSize,
        totalItems: CATALOG.length,
        totalPages: Math.max(1, Math.ceil(CATALOG.length / pageSize)),
      },
    });
  }),

  http.get(`${API}/events/:eventId`, ({ params }) => {
    const event = findEventDetail(String(params.eventId));

    if (!event) {
      return jsonError(404, "NOT_FOUND", "Acara tidak ditemukan.");
    }

    return HttpResponse.json({ data: event });
  }),

  http.post(
    `${API}/events/:eventId/registrations`,
    async ({ params, request }) => {
      const eventId = String(params.eventId);
      const event = findEventDetail(eventId);

      if (!event) {
        return jsonError(404, "NOT_FOUND", "Acara tidak ditemukan.");
      }

      if (event.status === "CANCELLED" || event.displayStatus === "CANCELLED") {
        return jsonError(
          409,
          "EVENT_CANCELLED",
          "Acara ini dibatalkan oleh penyelenggara.",
        );
      }

      if (
        event.displayStatus === "ENDED" ||
        event.displayStatus === "REGISTRATION_CLOSED"
      ) {
        return jsonError(
          409,
          "REGISTRATION_CLOSED",
          "Pendaftaran acara ini sudah ditutup.",
        );
      }

      const existing = registrations.find((item) => item.event.id === eventId);

      if (existing && existing.status !== "CANCELLED") {
        if (existing.status === "REJECTED") {
          return jsonError(
            409,
            "REGISTRATION_REJECTED",
            "Pendaftaran Anda sebelumnya ditolak; Anda tidak dapat mendaftar lagi.",
          );
        }

        return jsonError(
          409,
          "ALREADY_REGISTERED",
          "Anda sudah terdaftar pada acara ini.",
        );
      }

      if (event.displayStatus === "QUOTA_FULL") {
        return jsonError(409, "QUOTA_FULL", "Kuota acara sudah penuh.");
      }

      const body = (await request.json().catch(() => null)) as {
        dynamicFormResponses?: Record<string, unknown>;
      } | null;
      const parsed = buildResponsesSchema(event.dynamicFormSchema).safeParse(
        body?.dynamicFormResponses ?? {},
      );

      if (!parsed.success) {
        return jsonError(
          422,
          "VALIDATION_FAILED",
          "Validasi data gagal.",
          parsed.error.issues.map((issue) => ({
            field: `dynamicFormResponses.${String(issue.path[0] ?? "")}`,
            code: "ANSWER_INVALID",
            message: issue.message,
          })),
        );
      }

      const registration: StudentRegistrationFixture = {
        id: MOCK_REGISTRATION_ID,
        status: event.requiresSelection ? "PENDING" : "REGISTERED",
        registrationDate: "2026-10-28T03:00:00.000Z",
        cancelledAt: null,
        decidedAt: null,
        decisionNote: null,
        dynamicFormResponses: parsed.data,
        event,
      };

      registrations = [
        registration,
        ...registrations.filter((item) => item.event.id !== eventId),
      ];

      return HttpResponse.json({ data: registration }, { status: 201 });
    },
  ),

  http.get(`${API}/student/registrations`, ({ request }) => {
    const url = new URL(request.url);
    const eventId = url.searchParams.get("eventId");
    const status = url.searchParams.get("status");
    const page = positiveInt(url.searchParams.get("page"), 1);
    const pageSize = Math.min(
      50,
      positiveInt(url.searchParams.get("pageSize"), 20),
    );

    const filtered = registrations.filter((item) => {
      if (eventId && item.event.id !== eventId) return false;
      if (!status) return true;
      if (status === "REGISTERED") {
        return item.status === "REGISTERED" || item.status === "ATTENDED";
      }

      return item.status === status;
    });
    const start = (page - 1) * pageSize;

    return HttpResponse.json({
      data: filtered.slice(start, start + pageSize),
      meta: {
        page,
        pageSize,
        totalItems: filtered.length,
        totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
        counts: {
          all: registrations.length,
          PENDING: registrations.filter((item) => item.status === "PENDING")
            .length,
          REGISTERED: registrations.filter(
            (item) =>
              item.status === "REGISTERED" || item.status === "ATTENDED",
          ).length,
          REJECTED: registrations.filter((item) => item.status === "REJECTED")
            .length,
          CANCELLED: registrations.filter((item) => item.status === "CANCELLED")
            .length,
        },
      },
    });
  }),

  http.get(`${API}/student/registrations/:registrationId`, ({ params }) => {
    const registration = registrations.find(
      (item) => item.id === String(params.registrationId),
    );

    if (!registration) {
      return jsonError(404, "NOT_FOUND", "Pendaftaran tidak ditemukan.");
    }

    const available =
      (registration.status === "REGISTERED" ||
        registration.status === "ATTENDED") &&
      registration.event.status !== "CANCELLED" &&
      registration.event.displayStatus !== "CANCELLED";
    const detail: TicketDetailFixture = {
      ...registration,
      student: {
        fullName: STUDENT_ACCOUNT.displayName,
        nim: MOCK_STUDENT_NIM,
      },
      ticket: {
        code: available ? mockTicketCode(registration.id) : null,
        available,
      },
    };

    return HttpResponse.json({ data: detail });
  }),

  http.post(
    `${API}/student/registrations/:registrationId/cancel`,
    ({ params }) => {
      const registration = registrations.find(
        (item) => item.id === String(params.registrationId),
      );

      if (!registration) {
        return jsonError(404, "NOT_FOUND", "Pendaftaran tidak ditemukan.");
      }

      if (
        registration.status !== "PENDING" &&
        registration.status !== "REGISTERED"
      ) {
        return jsonError(
          409,
          "REGISTRATION_NOT_CANCELLABLE",
          "Pendaftaran ini tidak dapat dibatalkan.",
        );
      }

      const cancelled: StudentRegistrationFixture = {
        ...registration,
        status: "CANCELLED",
        cancelledAt: "2026-10-29T02:00:00.000Z",
      };

      registrations = registrations.map((item) =>
        item.id === cancelled.id ? cancelled : item,
      );

      return HttpResponse.json({ data: cancelled });
    },
  ),

  http.post(`${API}/auth/signup/student`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
    } | null;
    const email = body?.email?.trim().toLowerCase() ?? "";

    if (email === STUDENT_ACCOUNT.email) {
      return jsonError(409, "EMAIL_TAKEN", "Email sudah terdaftar.", [
        { field: "email", message: "Email sudah terdaftar." },
      ]);
    }

    return HttpResponse.json(
      {
        data: {
          email,
          accountType: "STUDENT",
          emailVerificationSent: true,
        },
      },
      { status: 201 },
    );
  }),

  http.post(`${API}/auth/signup/organizer`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
    } | null;
    const email = body?.email?.trim().toLowerCase() ?? "";

    if (email === STUDENT_ACCOUNT.email) {
      return jsonError(409, "EMAIL_TAKEN", "Email sudah terdaftar.", [
        { field: "email", message: "Email sudah terdaftar." },
      ]);
    }

    if (!email.endsWith(".ac.id")) {
      return jsonError(422, "VALIDATION_FAILED", "Validasi data gagal.", [
        {
          field: "email",
          code: "EMAIL_DOMAIN_NOT_ALLOWED",
          message:
            "Email penyelenggara tidak boleh memakai domain email publik. Gunakan email institusi.",
        },
      ]);
    }

    return HttpResponse.json(
      {
        data: {
          email,
          accountType: "ORGANIZER",
          emailVerificationSent: true,
        },
      },
      { status: 201 },
    );
  }),

  http.post(`${API}/auth/verify-email`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      token?: string;
    } | null;

    if (body?.token === MOCK_VERIFY_TOKEN) {
      return HttpResponse.json({
        data: { accountType: "STUDENT", verified: true },
      });
    }

    if (body?.token === MOCK_VERIFY_ORGANIZER_TOKEN) {
      return HttpResponse.json({
        data: { accountType: "ORGANIZER", verified: true },
      });
    }

    return jsonError(
      400,
      "TOKEN_INVALID_OR_EXPIRED",
      "Tautan verifikasi tidak valid atau sudah kedaluwarsa.",
    );
  }),

  http.post(`${API}/auth/resend-verification`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
    } | null;
    const email = body?.email?.trim().toLowerCase() ?? "";

    if (email === RATE_LIMITED_EMAIL) {
      return jsonError(
        429,
        "RATE_LIMITED",
        "Terlalu banyak permintaan. Coba lagi nanti.",
        undefined,
        { "Retry-After": "42" },
      );
    }

    return HttpResponse.json(
      { data: { message: RESEND_VERIFICATION_MESSAGE } },
      { status: 202 },
    );
  }),

  http.post(`${API}/auth/forgot-password`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
    } | null;
    const email = body?.email?.trim().toLowerCase() ?? "";

    if (email === RATE_LIMITED_EMAIL) {
      return jsonError(
        429,
        "RATE_LIMITED",
        "Terlalu banyak permintaan. Coba lagi nanti.",
        undefined,
        { "Retry-After": "3600" },
      );
    }

    return HttpResponse.json(
      { data: { message: FORGOT_PASSWORD_MESSAGE } },
      { status: 202 },
    );
  }),

  http.post(`${API}/auth/reset-password`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      token?: string;
    } | null;

    if (body?.token === MOCK_RESET_TOKEN) {
      return HttpResponse.json({ data: { reset: true } });
    }

    return jsonError(
      400,
      "TOKEN_INVALID_OR_EXPIRED",
      "Tautan pengaturan ulang kata sandi tidak valid atau sudah kedaluwarsa.",
    );
  }),

  http.post(`${API}/auth/login`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
      password?: string;
    } | null;
    const email = body?.email?.trim().toLowerCase() ?? "";

    if (email === RATE_LIMITED_EMAIL) {
      return jsonError(
        429,
        "RATE_LIMITED",
        "Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit.",
        undefined,
        { "Retry-After": "600" },
      );
    }

    if (body?.password !== MOCK_PASSWORD) {
      return jsonError(
        401,
        "INVALID_CREDENTIALS",
        "Email atau kata sandi salah",
      );
    }

    let account: AccountFixture | null = null;
    if (email === STUDENT_ACCOUNT.email) {
      account = STUDENT_ACCOUNT;
    } else if (email === ORGANIZER_ACCOUNT.email) {
      account = ORGANIZER_ACCOUNT;
    } else if (email === PENDING_ORGANIZER_ACCOUNT.email) {
      account = PENDING_ORGANIZER_ACCOUNT;
    } else {
      return jsonError(401, "INVALID_CREDENTIALS", "Email atau kata sandi salah");
    }

    // Set session cookie for mock API (mirrors real API behavior)
    // Use local cookie name `rt_session` (not `__Host-rt_session`) and a proper JWT
    // Mock only runs in dev (HTTP), so omit `Secure` flag entirely
    const token = makeToken({ account_type: account.role, sub: account.id });
    const cookie = `rt_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
    return HttpResponse.json(
      { data: { account } },
      { headers: { "Set-Cookie": cookie } }
    );
  }),

  http.get(`${API}/auth/me`, ({ request }) => {
    const cookie = request.headers.get("cookie") ?? "";
    // Return account based on cookie presence (mock behavior)
    if (!cookie.includes("rt_session")) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi yang valid");
    }
    // Extract and decode JWT from cookie to get account type
    const match = cookie.match(/rt_session=([^;]+)/);
    if (!match || !match[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi yang valid");
    }
    const token = match[1];
    // Decode JWT payload (second segment)
    const segments = token.split(".");
    if (segments.length < 2 || !segments[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }
    try {
      const base64 = segments[1].replace(/-/g, "+").replace(/_/g, "/");
      const padding = (4 - (base64.length % 4)) % 4;
      const padded = base64.padEnd(base64.length + padding, "=");
      // Use Buffer for Node.js compatibility (atob is browser-only)
      const decoded = typeof atob !== "undefined"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf-8");
      const payload = JSON.parse(decoded) as { account_type?: string; sub?: string };
      const accountType = payload.account_type;
      const sub = payload.sub;
      let account: AccountFixture = STUDENT_ACCOUNT;
      if (accountType === "ORGANIZER") {
        // Return specific organizer account based on sub (user ID)
        if (sub === PENDING_ORGANIZER_ACCOUNT.id) {
          account = PENDING_ORGANIZER_ACCOUNT;
        } else {
          account = ORGANIZER_ACCOUNT;
        }
      } else if (accountType === "ADMIN") {
        account = ADMIN_ACCOUNT;
      }
      return HttpResponse.json({ data: account });
    } catch {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }
  }),

  http.post(
    `${API}/auth/logout`,
    () =>
      new HttpResponse(null, {
        status: 204,
        // Mock only runs in dev (HTTP), omit Secure flag
        headers: { "Set-Cookie": "rt_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" },
      }),
  ),

  http.post(`${API}/admin/auth/login`, async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      email?: string;
      password?: string;
    } | null;
    const email = body?.email?.trim().toLowerCase() ?? "";

    if (email === RATE_LIMITED_EMAIL) {
      return jsonError(
        429,
        "RATE_LIMITED",
        "Terlalu banyak percobaan masuk. Coba lagi nanti.",
        undefined,
        { "Retry-After": "900" },
      );
    }

    if (body?.password !== MOCK_PASSWORD || email !== ADMIN_ACCOUNT.email) {
      return jsonError(
        401,
        "INVALID_CREDENTIALS",
        "Email atau kata sandi salah",
      );
    }

    // Set admin session cookie
    // Mock only runs in dev (HTTP), omit Secure flag
    const token = makeToken({ account_type: ADMIN_ACCOUNT.role, sub: ADMIN_ACCOUNT.id });
    const cookie = `rt_admin=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`;
    return HttpResponse.json(
      { data: { account: ADMIN_ACCOUNT } },
      { headers: { "Set-Cookie": cookie } }
    );
  }),

  http.get(`${API}/admin/auth/me`, ({ request }) => {
    const cookie = request.headers.get("cookie") ?? "";
    if (!cookie.includes("rt_admin")) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi admin yang valid");
    }
    // Extract and decode JWT from cookie
    const match = cookie.match(/rt_admin=([^;]+)/);
    if (!match || !match[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi admin yang valid");
    }
    const token = match[1];
    const segments = token.split(".");
    if (segments.length < 2 || !segments[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }
    try {
      const base64 = segments[1].replace(/-/g, "+").replace(/_/g, "/");
      const padding = (4 - (base64.length % 4)) % 4;
      const padded = base64.padEnd(base64.length + padding, "=");
      // Use Buffer for Node.js compatibility (atob is browser-only)
      const decoded = typeof atob !== "undefined"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf-8");
      const payload = JSON.parse(decoded) as { account_type?: string };
      if (payload.account_type !== "ADMIN") {
        return jsonError(403, "FORBIDDEN", "Akses ditolak");
      }
    } catch {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }
    return HttpResponse.json({ data: ADMIN_ACCOUNT });
  }),

  http.post(
    `${API}/admin/auth/logout`,
    () =>
      new HttpResponse(null, {
        status: 204,
        // Mock only runs in dev (HTTP), omit Secure flag
        headers: { "Set-Cookie": "rt_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" },
      }),
  ),

  http.get(`${API}/admin/verifications`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get("status") ?? "PENDING";
    const page = positiveInt(url.searchParams.get("page"), 1);
    const pageSize = Math.min(
      50,
      positiveInt(url.searchParams.get("pageSize"), 20),
    );

    if (
      status !== "PENDING" &&
      status !== "NEED_MORE_DOCS" &&
      status !== "APPROVED" &&
      status !== "REJECTED"
    ) {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "status",
          code: "invalid_enum_value",
          message: "Status pengajuan tidak dikenal",
        },
      ]);
    }

    const all = listMockAdminVerifications();
    const counts = {
      PENDING: all.filter((item) => item.status === "PENDING").length,
      NEED_MORE_DOCS: all.filter((item) => item.status === "NEED_MORE_DOCS")
        .length,
      APPROVED: all.filter((item) => item.status === "APPROVED").length,
      REJECTED: all.filter((item) => item.status === "REJECTED").length,
    };
    const overdueCount = all.filter(
      (item) => item.status === "PENDING" && item.isOverdue,
    ).length;

    const filtered = all.filter((item) => item.status === status);
    const sorted = [...filtered].sort((left, right) => {
      if (status === "PENDING") {
        return left.createdAt.localeCompare(right.createdAt);
      }

      return (right.reviewedAt ?? right.createdAt).localeCompare(
        left.reviewedAt ?? left.createdAt,
      );
    });
    const start = (page - 1) * pageSize;
    const rows = sorted.slice(start, start + pageSize).map((item) => ({
      id: item.id,
      status: item.status,
      createdAt: item.createdAt,
      reviewedAt: item.reviewedAt,
      documentCount: item.documents.length,
      isOverdue: item.isOverdue,
      organization: {
        id: item.organization.id,
        name: item.organization.name,
        email: item.organization.email,
      },
    }));

    return HttpResponse.json({
      data: rows,
      meta: {
        page,
        pageSize,
        totalItems: filtered.length,
        totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
        counts,
        overdueCount,
      },
    });
  }),

  http.get(`${API}/admin/verifications/:verificationId`, ({ params }) => {
    const verification = listMockAdminVerifications().find(
      (item) => item.id === params.verificationId,
    );

    if (!verification) {
      return jsonError(404, "NOT_FOUND", "Pengajuan tidak ditemukan.");
    }

    return HttpResponse.json({ data: adminVerificationDetail(verification) });
  }),

  http.post(
    `${API}/admin/verifications/:verificationId/documents/:documentId/preview-url`,
    ({ params }) => {
      const verification = listMockAdminVerifications().find(
        (item) => item.id === params.verificationId,
      );

      if (!verification) {
        return jsonError(404, "NOT_FOUND", "Pengajuan tidak ditemukan.");
      }

      const document = verification.documents.find(
        (item) => item.id === params.documentId,
      );

      if (!document || document.purged) {
        return jsonError(404, "NOT_FOUND", "Berkas tidak ditemukan.");
      }

      return HttpResponse.json({
        data: {
          url: `https://storage.example/legal-documents/${verification.id}/${document.id}?X-Amz-Signature=mock&X-Amz-Expires=120`,
          expiresAt: new Date(Date.now() + 120_000).toISOString(),
          mimeType: document.mimeType,
          originalFilename: document.originalFilename,
        },
      });
    },
  ),

  http.post(
    `${API}/admin/verifications/:verificationId/decision`,
    async ({ params, request }) => {
      const verification = listMockAdminVerifications().find(
        (item) => item.id === params.verificationId,
      );

      if (!verification) {
        return jsonError(404, "NOT_FOUND", "Pengajuan tidak ditemukan.");
      }

      const body = (await request.json().catch(() => null)) as {
        decision?: string;
        notes?: string;
      } | null;
      const decision = body?.decision;
      const notes = typeof body?.notes === "string" ? body.notes.trim() : "";

      if (
        decision !== "APPROVED" &&
        decision !== "REJECTED" &&
        decision !== "NEED_MORE_DOCS"
      ) {
        return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
          {
            field: "decision",
            code: "invalid_enum_value",
            message: "Keputusan tidak dikenal",
          },
        ]);
      }

      if (
        (decision === "REJECTED" || decision === "NEED_MORE_DOCS") &&
        notes.length === 0
      ) {
        return jsonError(
          422,
          "NOTES_REQUIRED",
          "Catatan wajib diisi untuk keputusan ini.",
          [
            {
              field: "notes",
              code: "NOTES_REQUIRED",
              message: "Catatan wajib diisi untuk keputusan ini",
            },
          ],
        );
      }

      if (notes.length > 2000) {
        return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
          {
            field: "notes",
            code: "too_big",
            message: "Catatan maksimal 2.000 karakter",
          },
        ]);
      }

      if (verification.status !== "PENDING") {
        return jsonError(
          409,
          "VERIFICATION_ALREADY_DECIDED",
          "Pengajuan ini sudah diputuskan.",
        );
      }

      verification.status = decision;
      verification.notes = notes.length > 0 ? notes : null;
      verification.reviewedAt = "2026-12-14T02:00:00.000Z";
      verification.reviewedBy = {
        id: ADMIN_ACCOUNT.id,
        fullName: ADMIN_ACCOUNT.displayName,
      };

      return HttpResponse.json({ data: adminVerificationDetail(verification) });
    },
  ),

  http.get(`${API}/student/profile`, () =>
    HttpResponse.json({ data: studentProfile }),
  ),
  http.patch(`${API}/student/profile`, async ({ request }) => {
    const body = (await request.json()) as {
      fullName?: string;
      nim?: string | null;
    };

    if (typeof body.fullName === "string" && body.fullName.trim() === "") {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "fullName",
          code: "too_small",
          message: "Nama tidak boleh kosong",
        },
      ]);
    }

    if (body.fullName !== undefined) {
      studentProfile.fullName = body.fullName.trim();
    }

    if (body.nim !== undefined) {
      studentProfile.nim =
        body.nim === null || body.nim.trim() === "" ? null : body.nim.trim();
    }

    return HttpResponse.json({ data: studentProfile });
  }),

  http.post(`${API}/auth/change-password`, async ({ request }) => {
    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (body.currentPassword !== MOCK_PASSWORD) {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "currentPassword",
          code: "CURRENT_PASSWORD_INCORRECT",
          message: "Kata sandi lama salah",
        },
      ]);
    }

    if (body.newPassword === body.currentPassword) {
      return jsonError(
        422,
        "PASSWORD_POLICY",
        "Kata sandi baru tidak memenuhi kebijakan.",
        [
          {
            field: "newPassword",
            code: "PASSWORD_POLICY",
            message: "Kata sandi baru tidak boleh sama dengan kata sandi lama",
          },
        ],
      );
    }

    return HttpResponse.json({ data: { changed: true } });
  }),

  http.get(`${API}/admin/analytics/daily-signups`, ({ request }) => {
    const raw = new URL(request.url).searchParams.get("days") ?? "30";
    const days = Number(raw);

    if (days !== 7 && days !== 30 && days !== 90) {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "days",
          code: "invalid_format",
          message: "Rentang hari harus 7, 30, atau 90",
        },
      ]);
    }

    return HttpResponse.json({ data: dailySignupsFor(days) });
  }),

  http.get(`${API}/organizer/verification`, ({ request }) => {
    // Decode JWT from cookie to determine which organizer is logged in
    const cookie = request.headers.get("cookie") ?? "";
    if (!cookie.includes("rt_session")) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi yang valid");
    }
    const match = cookie.match(/rt_session=([^;]+)/);
    if (!match || !match[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi yang valid");
    }
    const token = match[1];
    const segments = token.split(".");
    if (segments.length < 2 || !segments[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }
    try {
      const base64 = segments[1].replace(/-/g, "+").replace(/_/g, "/");
      const padding = (4 - (base64.length % 4)) % 4;
      const padded = base64.padEnd(base64.length + padding, "=");
      // Use Buffer for Node.js compatibility (atob is browser-only)
      const decoded = typeof atob !== "undefined"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf-8");
      const payload = JSON.parse(decoded) as { account_type?: string; sub?: string };
      const accountType = payload.account_type;
      const sub = payload.sub;

      if (accountType !== "ORGANIZER") {
        return jsonError(403, "FORBIDDEN", "Akses ditolak");
      }

      // Return verification data based on organizer account
      let verification: OrganizerVerificationFixture;
      if (sub === PENDING_ORGANIZER_ACCOUNT.id) {
        verification = PENDING_ORGANIZER_VERIFICATION;
      } else {
        verification = organizerVerification; // Uses the shared state for APPROVED organizer
      }

      return HttpResponse.json({ data: verification });
    } catch {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }
  }),

  http.post(`${API}/organizer/verification`, async ({ request }) => {
    // Decode JWT to determine which organizer is submitting
    const cookie = request.headers.get("cookie") ?? "";
    if (!cookie.includes("rt_session")) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi yang valid");
    }
    const match = cookie.match(/rt_session=([^;]+)/);
    if (!match || !match[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi yang valid");
    }
    const token = match[1];
    const segments = token.split(".");
    if (segments.length < 2 || !segments[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }
    let payload: { account_type?: string; sub?: string };
    try {
      const base64 = segments[1].replace(/-/g, "+").replace(/_/g, "/");
      const padding = (4 - (base64.length % 4)) % 4;
      const padded = base64.padEnd(base64.length + padding, "=");
      // Use Buffer for Node.js compatibility (atob is browser-only)
      const decoded = typeof atob !== "undefined"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf-8");
      payload = JSON.parse(decoded) as { account_type?: string; sub?: string };
    } catch {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }

    const accountType = payload.account_type;
    const sub = payload.sub;

    if (accountType !== "ORGANIZER") {
      return jsonError(403, "FORBIDDEN", "Akses ditolak");
    }

    // Use the correct verification state for this organizer
    let verification: OrganizerVerificationFixture;
    if (sub === PENDING_ORGANIZER_ACCOUNT.id) {
      verification = PENDING_ORGANIZER_VERIFICATION;
    } else {
      verification = organizerVerification;
    }

    const body = (await request.json()) as {
      documents?: Array<{
        objectKey: string;
        originalFilename: string;
        mimeType: string;
        sizeBytes: number;
      }>;
    };

    if (!verification.emailVerified) {
      return jsonError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Verifikasi email Anda sebelum mengirim dokumen.",
      );
    }

    if (verification.verificationState === "PENDING") {
      return jsonError(
        409,
        "VERIFICATION_ALREADY_PENDING",
        "Pengajuan verifikasi masih menunggu tinjauan.",
      );
    }

    if (
      verification.verificationState === "REJECTED" ||
      verification.verificationState === "APPROVED"
    ) {
      return jsonError(
        409,
        "VERIFICATION_NOT_RESUBMITTABLE",
        "Pengajuan verifikasi tidak dapat dikirim ulang pada status ini.",
      );
    }

    const documents = body.documents ?? [];

    if (documents.length < 1) {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "documents",
          code: "too_small",
          message: "Unggah minimal 1 berkas",
        },
      ]);
    }

    if (documents.length > organizerVerification.limits.maxFiles) {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "documents",
          code: "too_big",
          message: `Maksimal ${organizerVerification.limits.maxFiles} berkas`,
        },
      ]);
    }

    const createdAt = new Date().toISOString();
    const submission: VerificationSubmissionFixture = {
      id: crypto.randomUUID(),
      status: "PENDING",
      notes: null,
      createdAt,
      reviewedAt: null,
      documents: documents.map((document) => ({
        id: crypto.randomUUID(),
        originalFilename: document.originalFilename,
        mimeType: document.mimeType,
        sizeBytes: document.sizeBytes,
        createdAt,
      })),
    };

    organizerVerification = {
      ...organizerVerification,
      verificationState: "PENDING",
      canSubmit: false,
      current: submission,
      history: organizerVerification.current
        ? [organizerVerification.current, ...organizerVerification.history]
        : organizerVerification.history,
    };

    return HttpResponse.json({ data: submission }, { status: 201 });
  }),

  http.get(`${API}/organizer/profile`, () =>
    HttpResponse.json({ data: organizerProfile }),
  ),

  http.get(`${API}/organizer/dashboard`, () => {
    const now = new Date();
    const sorted = [...organizerEvents].sort((left, right) =>
      right.updatedAt.localeCompare(left.updatedAt),
    );
    const recentEvents = sorted.map((event) => organizerEventRow(event, now));
    const counts = {
      totalEvents: sorted.length,
      openEvents: recentEvents.filter(
        (event) =>
          event.displayStatus === "OPEN" ||
          event.displayStatus === "QUOTA_FULL",
      ).length,
      totalRegistered: sorted.reduce(
        (total, event) => total + event.currentRegistered,
        0,
      ),
      pendingSelection: sorted
        .filter(
          (event) =>
            event.status === "PUBLISHED" &&
            deriveDisplayStatus(event, now) !== "ENDED",
        )
        .reduce((total, event) => total + event.pendingCount, 0),
    };

    return HttpResponse.json({
      data: { counts, recentEvents: recentEvents.slice(0, 5) },
    });
  }),

  http.get(`${API}/organizer/events`, ({ request }) => {
    const url = new URL(request.url);
    const tab = parseOrganizerTab(url.searchParams.get("tab"));
    const page = positiveInt(url.searchParams.get("page"), 1);
    const pageSize = Math.min(
      50,
      positiveInt(url.searchParams.get("pageSize"), 20),
    );
    const now = new Date();
    const sorted = [...organizerEvents].sort((left, right) =>
      right.updatedAt.localeCompare(left.updatedAt),
    );
    const filtered = tab
      ? sorted.filter((event) => tabCondition(event, tab, now))
      : sorted;
    const start = (page - 1) * pageSize;
    const counts = {
      all: sorted.length,
      draft: sorted.filter((event) => tabCondition(event, "draft", now)).length,
      open: sorted.filter((event) => tabCondition(event, "open", now)).length,
      closed: sorted.filter((event) => tabCondition(event, "closed", now))
        .length,
      ended: sorted.filter((event) => tabCondition(event, "ended", now)).length,
      cancelled: sorted.filter((event) => tabCondition(event, "cancelled", now))
        .length,
    };

    return HttpResponse.json({
      data: filtered
        .slice(start, start + pageSize)
        .map((event) => organizerEventRow(event, now)),
      meta: {
        page,
        pageSize,
        totalItems: filtered.length,
        totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
        counts,
      },
    });
  }),

  http.post(`${API}/organizer/events`, async ({ request }) => {
    const body = (await request.json()) as EventRequestBody;
    const details = validateEventBody(body, { requireTitle: true });

    if (details.length > 0) {
      return jsonError(
        422,
        "VALIDATION_FAILED",
        "Permintaan tidak valid.",
        details,
      );
    }

    const now = new Date().toISOString();
    const eventDate = parseDateValue(body.eventDate);
    const deadline = parseDateValue(body.registrationDeadline);
    const posterKey = optionalString(body.posterKey);

    const event: OrganizerEventFixture = {
      id: crypto.randomUUID(),
      title: optionalString(body.title) ?? "",
      category: (body.category as OrganizerEventFixture["category"]) ?? null,
      posterUrl: posterKey ? `/api/mock-storage/${posterKey}` : null,
      posterKey,
      location: optionalString(body.location),
      description: optionalString(body.description),
      dynamicFormSchema: Array.isArray(body.dynamicFormSchema)
        ? (body.dynamicFormSchema as OrganizerEventFixture["dynamicFormSchema"])
        : [],
      publishedAt: null,
      eventDate: eventDate?.toISOString() ?? null,
      registrationDeadline: deadline?.toISOString() ?? null,
      maxQuota:
        body.maxQuota === undefined || body.maxQuota === null
          ? null
          : Number(body.maxQuota),
      currentRegistered: 0,
      pendingCount: 0,
      hasRegistrations: false,
      requiresSelection: body.requiresSelection === true,
      status: "DRAFT",
      displayStatus: "DRAFT",
      organizer: {
        id: ORGANIZER_ACCOUNT.id,
        name: ORGANIZER_ACCOUNT.displayName,
      },
      createdAt: now,
      updatedAt: now,
    };

    organizerEvents = [event, ...organizerEvents];

    return HttpResponse.json({ data: event }, { status: 201 });
  }),

  http.get(`${API}/organizer/events/:eventId`, ({ params }) => {
    const event = organizerEvents.find((item) => item.id === params.eventId);

    if (!event) {
      return jsonError(404, "EVENT_NOT_FOUND", "Acara tidak ditemukan.");
    }

    return HttpResponse.json({ data: event });
  }),

  http.patch(
    `${API}/organizer/events/:eventId`,
    async ({ params, request }) => {
      const event = organizerEvents.find((item) => item.id === params.eventId);

      if (!event) {
        return jsonError(404, "EVENT_NOT_FOUND", "Acara tidak ditemukan.");
      }

      const ended =
        event.eventDate !== null &&
        new Date(event.eventDate).getTime() <= Date.now();

      if (
        event.status === "CANCELLED" ||
        (event.status === "PUBLISHED" && ended)
      ) {
        return jsonError(
          409,
          "EVENT_NOT_EDITABLE",
          "Acara yang sudah selesai atau dibatalkan tidak dapat diubah.",
        );
      }

      const body = (await request.json()) as EventRequestBody;

      if (
        body.requiresSelection !== undefined &&
        event.status === "PUBLISHED"
      ) {
        return jsonError(
          409,
          "FIELD_LOCKED",
          "Pilihan seleksi tidak dapat diubah setelah acara terbit.",
        );
      }

      if (
        body.dynamicFormSchema !== undefined &&
        event.status === "PUBLISHED" &&
        event.hasRegistrations
      ) {
        return jsonError(
          409,
          "FORM_LOCKED",
          "Formulir pendaftaran tidak dapat diubah karena acara sudah memiliki pendaftar.",
        );
      }

      if (
        body.maxQuota !== undefined &&
        body.maxQuota !== null &&
        Number(body.maxQuota) < event.currentRegistered
      ) {
        return jsonError(
          409,
          "QUOTA_BELOW_REGISTERED",
          "Kuota tidak boleh lebih kecil dari jumlah pendaftar saat ini.",
        );
      }

      const details = validateEventBody(body, { requireTitle: false });
      const changedEventDate =
        body.eventDate !== undefined ? parseDateValue(body.eventDate) : null;
      const changedDeadline =
        body.registrationDeadline !== undefined
          ? parseDateValue(body.registrationDeadline)
          : null;

      if (
        body.eventDate !== undefined &&
        changedEventDate !== null &&
        changedEventDate.getTime() <= Date.now()
      ) {
        details.push({
          field: "eventDate",
          code: "DATE_IN_PAST",
          message: "Tanggal acara harus di masa depan.",
        });
      }

      if (
        body.registrationDeadline !== undefined &&
        changedDeadline !== null &&
        changedDeadline.getTime() <= Date.now()
      ) {
        details.push({
          field: "registrationDeadline",
          code: "DATE_IN_PAST",
          message: "Batas pendaftaran harus di masa depan.",
        });
      }

      if (details.length > 0) {
        return jsonError(
          422,
          "VALIDATION_FAILED",
          "Permintaan tidak valid.",
          details,
        );
      }

      const next = applyEventBody(event, body);
      organizerEvents = organizerEvents.map((item) =>
        item.id === next.id ? next : item,
      );

      return HttpResponse.json({ data: next });
    },
  ),

  http.post(`${API}/organizer/events/:eventId/publish`, ({ params }) => {
    const event = organizerEvents.find((item) => item.id === params.eventId);

    if (!event) {
      return jsonError(404, "EVENT_NOT_FOUND", "Acara tidak ditemukan.");
    }

    if (event.status !== "DRAFT") {
      return jsonError(
        409,
        "EVENT_NOT_EDITABLE",
        "Hanya draf yang dapat diterbitkan.",
      );
    }

    const details: DetailFixture[] = [];
    const required: Array<{
      field: keyof OrganizerEventFixture;
      message: string;
    }> = [
      { field: "title", message: "Judul acara wajib diisi." },
      { field: "category", message: "Kategori acara wajib dipilih." },
      { field: "location", message: "Lokasi acara wajib diisi." },
      { field: "description", message: "Deskripsi acara wajib diisi." },
      { field: "eventDate", message: "Tanggal acara wajib diisi." },
      {
        field: "registrationDeadline",
        message: "Batas pendaftaran wajib diisi.",
      },
      { field: "maxQuota", message: "Kuota acara wajib diisi." },
    ];

    for (const { field, message } of required) {
      if (event[field] === null || event[field] === "") {
        details.push({ field, code: "EVENT_INCOMPLETE", message });
      }
    }

    const eventDate =
      event.eventDate === null ? null : new Date(event.eventDate);
    const deadline =
      event.registrationDeadline === null
        ? null
        : new Date(event.registrationDeadline);

    if (eventDate === null || eventDate.getTime() <= Date.now()) {
      details.push({
        field: "eventDate",
        code: "DATE_IN_PAST",
        message: "Tanggal acara harus di masa depan.",
      });
    }

    if (deadline === null || deadline.getTime() <= Date.now()) {
      details.push({
        field: "registrationDeadline",
        code: "DATE_IN_PAST",
        message: "Batas pendaftaran harus di masa depan.",
      });
    }

    if (
      eventDate !== null &&
      deadline !== null &&
      deadline.getTime() > eventDate.getTime()
    ) {
      details.push({
        field: "registrationDeadline",
        code: "DEADLINE_AFTER_EVENT",
        message: "Batas pendaftaran tidak boleh melewati tanggal acara.",
      });
    }

    if (details.length > 0) {
      return jsonError(
        422,
        "VALIDATION_FAILED",
        "Permintaan tidak valid.",
        details,
      );
    }

    const now = new Date().toISOString();
    const published: OrganizerEventFixture = {
      ...event,
      status: "PUBLISHED",
      displayStatus: "OPEN",
      publishedAt: now,
      updatedAt: now,
    };

    organizerEvents = organizerEvents.map((item) =>
      item.id === published.id ? published : item,
    );

    return HttpResponse.json({ data: published });
  }),

  http.post(
    `${API}/organizer/events/:eventId/cancel`,
    async ({ params, request }) => {
      const event = organizerEvents.find((item) => item.id === params.eventId);

      if (!event) {
        return jsonError(404, "EVENT_NOT_FOUND", "Acara tidak ditemukan.");
      }

      const body = (await request.json().catch(() => null)) as {
        reason?: unknown;
      } | null;
      const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

      if (reason.length === 0 || reason.length > 1000) {
        return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
          {
            field: "reason",
            code: reason.length === 0 ? "NOTES_REQUIRED" : "too_big",
            message:
              reason.length === 0
                ? "Alasan pembatalan wajib diisi."
                : "Alasan maksimal 1.000 karakter.",
          },
        ]);
      }

      const displayStatus = deriveDisplayStatus(event, new Date());

      if (event.status !== "PUBLISHED" || displayStatus === "ENDED") {
        return jsonError(
          409,
          "EVENT_NOT_EDITABLE",
          "Hanya acara terbit yang belum selesai dapat dibatalkan.",
        );
      }

      const now = new Date().toISOString();
      const cancelled: OrganizerEventFixture = {
        ...event,
        status: "CANCELLED",
        displayStatus: "CANCELLED",
        cancellationReason: reason,
        updatedAt: now,
      };

      organizerEvents = organizerEvents.map((item) =>
        item.id === cancelled.id ? cancelled : item,
      );

      return HttpResponse.json({
        data: {
          event: cancelled,
          notifiedCount: event.currentRegistered + event.pendingCount,
        },
      });
    },
  ),

  http.delete(`${API}/organizer/events/:eventId`, ({ params }) => {
    const event = organizerEvents.find((item) => item.id === params.eventId);

    if (!event) {
      return jsonError(404, "EVENT_NOT_FOUND", "Acara tidak ditemukan.");
    }

    if (event.status !== "DRAFT") {
      return jsonError(
        409,
        "EVENT_NOT_DELETABLE",
        "Hanya draf yang dapat dihapus. Acara yang sudah terbit hanya dapat dibatalkan.",
      );
    }

    organizerEvents = organizerEvents.filter((item) => item.id !== event.id);

    return new HttpResponse(null, { status: 204 });
  }),

  http.get(
    `${API}/organizer/events/:eventId/registrations`,
    ({ params, request }) => {
      const eventId = String(params.eventId);
      const event = organizerEvents.find((item) => item.id === eventId);

      if (!event) {
        return jsonError(404, "NOT_FOUND", "Acara tidak ditemukan.");
      }

      const url = new URL(request.url);
      const rawStatus = url.searchParams.get("status");
      const filter =
        rawStatus &&
        (STUDENT_REGISTRATION_FILTERS as readonly string[]).includes(rawStatus)
          ? (rawStatus as StudentRegistrationFilter)
          : undefined;

      if (rawStatus && !filter) {
        return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
          {
            field: "status",
            code: "invalid_enum",
            message: "Status pendaftar tidak dikenal",
          },
        ]);
      }

      const rows = organizerRegistrants
        .filter((item) => item.eventId === eventId)
        .map((item) => item.registrant);
      const counts = {
        all: rows.length,
        PENDING: rows.filter((item) => item.status === "PENDING").length,
        REGISTERED: rows.filter(
          (item) => item.status === "REGISTERED" || item.status === "ATTENDED",
        ).length,
        REJECTED: rows.filter((item) => item.status === "REJECTED").length,
        CANCELLED: rows.filter((item) => item.status === "CANCELLED").length,
      };
      const filtered = filter
        ? rows.filter((item) =>
            filter === "REGISTERED"
              ? item.status === "REGISTERED" || item.status === "ATTENDED"
              : item.status === filter,
          )
        : rows;
      const sorted = [...filtered].sort((a, b) => {
        if (a.status === "PENDING" && b.status !== "PENDING") return -1;
        if (b.status === "PENDING" && a.status !== "PENDING") return 1;

        return (
          new Date(b.registrationDate).getTime() -
          new Date(a.registrationDate).getTime()
        );
      });

      const page = positiveInt(url.searchParams.get("page"), 1);
      const pageSize = Math.min(
        positiveInt(url.searchParams.get("pageSize"), 20),
        50,
      );
      const totalItems = sorted.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const data = sorted.slice((page - 1) * pageSize, page * pageSize);

      return HttpResponse.json({
        data,
        meta: {
          page,
          pageSize,
          totalItems,
          totalPages,
          counts,
          event: {
            id: event.id,
            title: event.title,
            requiresSelection: event.requiresSelection,
            maxQuota: event.maxQuota,
            currentRegistered: event.currentRegistered,
            status: event.status,
            displayStatus: deriveDisplayStatus(event, new Date()),
            dynamicFormSchema: event.dynamicFormSchema,
          },
        },
      });
    },
  ),

  http.post(
    `${API}/organizer/events/:eventId/registrations/:registrationId/accept`,
    ({ params }) => {
      const eventId = String(params.eventId);
      const event = organizerEvents.find((item) => item.id === eventId);
      const stored = organizerRegistrants.find(
        (item) =>
          item.eventId === eventId &&
          item.registrant.id === String(params.registrationId),
      );

      if (!event || !stored) {
        return jsonError(404, "NOT_FOUND", "Pendaftar tidak ditemukan.");
      }

      if (!event.requiresSelection) {
        return jsonError(
          409,
          "SELECTION_NOT_ENABLED",
          "Acara ini tidak memakai seleksi peserta.",
        );
      }

      const displayStatus = deriveDisplayStatus(event, new Date());

      if (event.status === "CANCELLED" || displayStatus === "CANCELLED") {
        return jsonError(
          409,
          "EVENT_CANCELLED",
          "Acara ini dibatalkan oleh penyelenggara.",
        );
      }

      if (displayStatus === "ENDED") {
        return jsonError(
          409,
          "EVENT_ENDED",
          "Acara sudah selesai sehingga peserta tidak dapat diterima.",
        );
      }

      if (stored.registrant.status !== "PENDING") {
        return jsonError(
          409,
          "REGISTRATION_NOT_PENDING",
          "Pendaftar ini sudah diputuskan sebelumnya.",
        );
      }

      if (
        event.maxQuota !== null &&
        event.currentRegistered >= event.maxQuota
      ) {
        return jsonError(409, "QUOTA_FULL", "Kuota sudah penuh.");
      }

      const now = new Date().toISOString();
      const decided: RegistrantFixture = {
        ...stored.registrant,
        status: "REGISTERED",
        decidedAt: now,
      };

      organizerRegistrants = organizerRegistrants.map((item) =>
        item.eventId === eventId && item.registrant.id === decided.id
          ? { ...item, registrant: decided }
          : item,
      );
      organizerEvents = organizerEvents.map((item) => {
        if (item.id !== eventId) return item;

        const next: OrganizerEventFixture = {
          ...item,
          currentRegistered: item.currentRegistered + 1,
          pendingCount: Math.max(0, item.pendingCount - 1),
          updatedAt: now,
        };

        return {
          ...next,
          displayStatus: deriveDisplayStatus(next, new Date()),
        };
      });

      return HttpResponse.json({ data: decided });
    },
  ),

  http.post(
    `${API}/organizer/events/:eventId/registrations/:registrationId/reject`,
    async ({ params, request }) => {
      const eventId = String(params.eventId);
      const event = organizerEvents.find((item) => item.id === eventId);
      const stored = organizerRegistrants.find(
        (item) =>
          item.eventId === eventId &&
          item.registrant.id === String(params.registrationId),
      );

      if (!event || !stored) {
        return jsonError(404, "NOT_FOUND", "Pendaftar tidak ditemukan.");
      }

      const body = (await request.json().catch(() => null)) as {
        note?: unknown;
      } | null;
      const note = typeof body?.note === "string" ? body.note.trim() : "";

      if (note.length > 1_000) {
        return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
          {
            field: "note",
            code: "too_big",
            message: "Catatan maksimal 1.000 karakter.",
          },
        ]);
      }

      if (!event.requiresSelection) {
        return jsonError(
          409,
          "SELECTION_NOT_ENABLED",
          "Acara ini tidak memakai seleksi peserta.",
        );
      }

      const displayStatus = deriveDisplayStatus(event, new Date());

      if (event.status === "CANCELLED" || displayStatus === "CANCELLED") {
        return jsonError(
          409,
          "EVENT_CANCELLED",
          "Acara ini dibatalkan oleh penyelenggara.",
        );
      }

      if (displayStatus === "ENDED") {
        return jsonError(
          409,
          "EVENT_ENDED",
          "Acara sudah selesai sehingga pendaftar tidak dapat ditolak.",
        );
      }

      if (stored.registrant.status !== "PENDING") {
        return jsonError(
          409,
          "REGISTRATION_NOT_PENDING",
          "Pendaftar ini sudah diputuskan sebelumnya.",
        );
      }

      const now = new Date().toISOString();
      const decided: RegistrantFixture = {
        ...stored.registrant,
        status: "REJECTED",
        decidedAt: now,
        decisionNote: note.length > 0 ? note : null,
      };

      organizerRegistrants = organizerRegistrants.map((item) =>
        item.eventId === eventId && item.registrant.id === decided.id
          ? { ...item, registrant: decided }
          : item,
      );
      organizerEvents = organizerEvents.map((item) =>
        item.id === eventId
          ? {
              ...item,
              pendingCount: Math.max(0, item.pendingCount - 1),
              updatedAt: now,
            }
          : item,
      );

      return HttpResponse.json({ data: decided });
    },
  ),

  http.get(
    `${API}/organizer/events/:eventId/registrations/export`,
    ({ params, request }) => {
      const eventId = String(params.eventId);
      const event = organizerEvents.find((item) => item.id === eventId);

      if (!event) {
        return jsonError(404, "NOT_FOUND", "Acara tidak ditemukan.");
      }

      const url = new URL(request.url);
      const format = url.searchParams.get("format");
      const rawStatus = url.searchParams.get("status");
      const filter =
        rawStatus &&
        (STUDENT_REGISTRATION_FILTERS as readonly string[]).includes(rawStatus)
          ? (rawStatus as StudentRegistrationFilter)
          : undefined;

      if (format !== "csv" && format !== "xlsx") {
        return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
          {
            field: "format",
            code: "invalid_enum",
            message: "Format ekspor harus csv atau xlsx",
          },
        ]);
      }

      if (rawStatus && !filter) {
        return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
          {
            field: "status",
            code: "invalid_enum",
            message: "Status pendaftar tidak dikenal",
          },
        ]);
      }

      const rows = organizerRegistrants
        .filter((item) => item.eventId === eventId)
        .map((item) => item.registrant)
        .filter((item) =>
          filter
            ? filter === "REGISTERED"
              ? item.status === "REGISTERED" || item.status === "ATTENDED"
              : item.status === filter
            : true,
        )
        .sort((a, b) => {
          if (a.status === "PENDING" && b.status !== "PENDING") return -1;
          if (b.status === "PENDING" && a.status !== "PENDING") return 1;

          return (
            new Date(b.registrationDate).getTime() -
            new Date(a.registrationDate).getTime()
          );
        });

      const header = [
        "No",
        "Nama",
        "Email",
        "NIM",
        "Status",
        "Tanggal Daftar (WIB)",
        "Catatan Seleksi",
        ...event.dynamicFormSchema.map((field) => field.label),
      ];
      const lines = [
        header.map(csvCell).join(","),
        ...rows.map((row, index) =>
          [
            String(index + 1),
            row.student.fullName,
            row.student.email,
            row.student.nim ?? "",
            registrantStatusLabel(row.status, event.requiresSelection),
            wibTimestamp(row.registrationDate),
            row.decisionNote ?? "",
            ...event.dynamicFormSchema.map((field) =>
              exportAnswer(row.dynamicFormResponses[field.field]),
            ),
          ]
            .map(csvCell)
            .join(","),
        ),
      ];
      const csv = `\uFEFF${lines.join("\r\n")}\r\n`;
      const filename = `pendaftar-${slugify(event.title)}-${wibDateStamp(new Date())}.${format}`;

      return new HttpResponse(csv, {
        status: 200,
        headers: {
          "Content-Type":
            format === "csv"
              ? "text/csv; charset=utf-8"
              : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    },
  ),

  http.post(`${API}/organizer/uploads/presign`, async ({ request }) => {
    // Decode JWT from cookie to determine which organizer is uploading
    const cookie = request.headers.get("cookie") ?? "";
    if (!cookie.includes("rt_session")) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi yang valid");
    }
    const match = cookie.match(/rt_session=([^;]+)/);
    if (!match || !match[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Tidak ada sesi yang valid");
    }
    const token = match[1];
    const segments = token.split(".");
    if (segments.length < 2 || !segments[1]) {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }
    let organizerId = PENDING_ORGANIZER_ACCOUNT.id;
    let emailVerified = true;
    try {
      const base64 = segments[1].replace(/-/g, "+").replace(/_/g, "/");
      const padding = (4 - (base64.length % 4)) % 4;
      const padded = base64.padEnd(base64.length + padding, "=");
      // Use Buffer for Node.js compatibility (atob is browser-only)
      const decoded = typeof atob !== "undefined"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf-8");
      const payload = JSON.parse(decoded) as { account_type?: string; sub?: string };
      const accountType = payload.account_type;
      const sub = payload.sub;

      if (accountType !== "ORGANIZER") {
        return jsonError(403, "FORBIDDEN", "Akses ditolak");
      }

      // Use the organizer ID from JWT
      organizerId = sub ?? PENDING_ORGANIZER_ACCOUNT.id;
      // Check email verified for this specific organizer
      if (sub === PENDING_ORGANIZER_ACCOUNT.id) {
        emailVerified = PENDING_ORGANIZER_VERIFICATION.emailVerified;
      } else {
        emailVerified = organizerVerification.emailVerified;
      }
    } catch {
      return jsonError(401, "UNAUTHENTICATED", "Sesi tidak valid");
    }

    const body = (await request.json()) as {
      purpose?: "POSTER" | "VERIFICATION_DOCUMENT";
      filename?: string;
      mimeType?: string;
      sizeBytes?: number;
    };

    if (body.purpose !== "POSTER" && body.purpose !== "VERIFICATION_DOCUMENT") {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "purpose",
          code: "invalid_enum",
          message: "Tujuan unggah tidak dikenal",
        },
      ]);
    }

    if (
      body.purpose === "VERIFICATION_DOCUMENT" &&
      !emailVerified
    ) {
      return jsonError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Verifikasi email Anda sebelum mengunggah dokumen.",
      );
    }

    const limits =
      body.purpose === "POSTER"
        ? UPLOAD_LIMITS.POSTER
        : UPLOAD_LIMITS.VERIFICATION_DOCUMENT;
    const mimeType = body.mimeType ?? "";
    const sizeBytes = body.sizeBytes ?? 0;

    if (!(limits.ALLOWED_MIMES as readonly string[]).includes(mimeType)) {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "mimeType",
          code: "FILE_TYPE_NOT_ALLOWED",
          message: "Tipe berkas tidak diizinkan",
        },
      ]);
    }

    if (sizeBytes <= 0 || sizeBytes > limits.MAX_SIZE_BYTES) {
      return jsonError(422, "VALIDATION_FAILED", "Permintaan tidak valid.", [
        {
          field: "sizeBytes",
          code: "FILE_TOO_LARGE",
          message: "Ukuran berkas melebihi batas",
        },
      ]);
    }

    const extension =
      mimeType === "application/pdf"
        ? "pdf"
        : mimeType === "image/png"
          ? "png"
          : "jpg";
    const prefix = body.purpose === "POSTER" ? "posters" : "legal-documents";
    const objectKey = `${prefix}/${organizerId}/${crypto.randomUUID()}.${extension}`;

    return HttpResponse.json({
      data: {
        objectKey,
        // Use same-origin URL so MSW Service Worker can intercept it
        uploadUrl: `/api/mock-storage/${objectKey}`,
        method: "PUT",
        headers: { "Content-Type": mimeType },
        expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      },
    });
  }),

  // Mock handler for PUT & GET to mock storage (same-origin, interceptable by MSW)
  http.put("/api/mock-storage/*", async ({ request }) => {
    const url = new URL(request.url);
    const key = url.pathname.replace(/^\/api\/mock-storage\//, "");
    const body = await request.arrayBuffer();
    const contentType = request.headers.get("content-type") ?? "image/jpeg";
    mockStorageFiles.set(key, { body, contentType });
    return new HttpResponse(null, { status: 200 });
  }),

  http.get("/api/mock-storage/*", ({ request }) => {
    const url = new URL(request.url);
    const key = url.pathname.replace(/^\/api\/mock-storage\//, "");
    const stored = mockStorageFiles.get(key);
    if (!stored) {
      return new HttpResponse(null, { status: 404 });
    }
    return new HttpResponse(stored.body, {
      status: 200,
      headers: { "Content-Type": stored.contentType },
    });
  }),
];
