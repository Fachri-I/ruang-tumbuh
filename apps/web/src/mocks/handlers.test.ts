import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { apiFetch } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import {
  DAILY_END_DATE,
  EVENT_DETAILS,
  MOCK_PASSWORD,
  MOCK_REGISTRATION_ID,
  MOCK_RESET_TOKEN,
  MOCK_STUDENT_NIM,
  MOCK_VERIFY_TOKEN,
  ORGANIZER_ACCOUNT,
  RATE_LIMITED_EMAIL,
  STUDENT_ACCOUNT,
  STUDENT_PROFILE,
  mockTicketCode,
  studentRegistrationFixture,
  type AccountFixture,
  type DailySignupsFixture,
  type EventDetailFixture,
  type EventSummaryFixture,
  type StudentRegistrationFixture,
  type StudentProfileFixture,
  type TicketDetailFixture,
} from "@/mocks/fixtures";
import {
  resetMockEventDetails,
  resetMockRegistrations,
  resetMockStudentProfile,
  seedMockEventDetail,
  seedMockRegistration,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
  resetMockRegistrations();
  resetMockEventDetails();
  resetMockStudentProfile();
});

afterAll(() => {
  server.close();
});

describe("handler MSW dari kontrak 3.8", () => {
  it("A-43 /health membalas amplop data", async () => {
    await expect(apiFetch("/health")).resolves.toEqual({
      data: { status: "ok" },
    });
  });

  it("A-11 katalog memakai amplop data + meta dan tanpa kolom internal", async () => {
    const { data, meta } = await apiFetch<EventSummaryFixture[]>("/events", {
      query: { page: 1, pageSize: 12 },
    });

    expect(meta).toMatchObject({
      page: 1,
      pageSize: 12,
      totalItems: 3,
      totalPages: 1,
    });
    expect(data).toHaveLength(3);
    expect(data.every((event) => event.status === "PUBLISHED")).toBe(true);
    expect(data.map((event) => event.displayStatus)).toEqual([
      "OPEN",
      "QUOTA_FULL",
      "REGISTRATION_CLOSED",
    ]);
    expect(data[1]?.posterUrl).toBe("/images/posters/workshop.jpg");
    expect(JSON.stringify(data)).not.toMatch(
      /passwordHash|deletedAt|organizerId|posterKey|documentKey|studentId/,
    );
  });

  it("A-12 detail memuat description dan dynamicFormSchema", async () => {
    const seminarId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const { data } = await apiFetch<EventDetailFixture>(`/events/${seminarId}`);

    expect(data.category).toBe("SEMINAR");
    expect(data.description).toContain("jalur beasiswa");
    expect(data.dynamicFormSchema).toEqual([]);
    expect(data.publishedAt).toBeTruthy();
  });

  it("A-12 ID tidak dikenal menjadi 404 NOT_FOUND", async () => {
    const error = await apiFetch("/events/tidak-ada").catch(
      (value: unknown) => value,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("A-05 login berhasil mengembalikan Account dengan homePath", async () => {
    const { data } = await apiFetch<{ account: AccountFixture }>(
      "/auth/login",
      {
        method: "POST",
        body: { email: STUDENT_ACCOUNT.email, password: MOCK_PASSWORD },
      },
    );

    expect(data.account).toEqual(STUDENT_ACCOUNT);
    expect(data.account.homePath).toBe("/student/registrations");
  });

  it("A-05 kredensial salah menjadi 401 INVALID_CREDENTIALS", async () => {
    const error = await apiFetch("/auth/login", {
      method: "POST",
      body: { email: STUDENT_ACCOUNT.email, password: "salah" },
    }).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Email atau kata sandi salah",
    });
  });

  it("A-05 penyelenggara mengembalikan Account dengan jenis ORGANIZER", async () => {
    const { data } = await apiFetch<{ account: AccountFixture }>(
      "/auth/login",
      {
        method: "POST",
        body: { email: ORGANIZER_ACCOUNT.email, password: MOCK_PASSWORD },
      },
    );

    expect(data.account).toEqual(ORGANIZER_ACCOUNT);
    expect(data.account.homePath).toBe("/organizer");
  });

  it("A-05 email yang dibatasi membawa Retry-After", async () => {
    const error = await apiFetch("/auth/login", {
      method: "POST",
      body: { email: RATE_LIMITED_EMAIL, password: MOCK_PASSWORD },
    }).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
      retryAfter: 600,
    });
  });

  it("A-07 /auth/me mengembalikan Account yang sama", async () => {
    // In MSW node test environment, cookies don't persist between requests.
    // We manually pass the cookie with a valid JWT that the mock login handler sets.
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
    const token = makeToken({ account_type: "STUDENT", sub: STUDENT_ACCOUNT.id });
    const cookie = `rt_session=${token}`;
    await expect(
      apiFetch<AccountFixture>("/auth/me", {
        headers: { cookie },
      }),
    ).resolves.toEqual({
      data: STUDENT_ACCOUNT,
    });
  });

  it("A-03 token sah mengembalikan jenis akun tanpa sesi", async () => {
    await expect(
      apiFetch("/auth/verify-email", {
        method: "POST",
        body: { token: MOCK_VERIFY_TOKEN },
      }),
    ).resolves.toEqual({
      data: { accountType: "STUDENT", verified: true },
    });
  });

  it("A-03 token tidak sah menjadi 400 TOKEN_INVALID_OR_EXPIRED", async () => {
    const error = await apiFetch("/auth/verify-email", {
      method: "POST",
      body: { token: "x".repeat(43) },
    }).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: "TOKEN_INVALID_OR_EXPIRED",
    });
  });

  it("A-04 membalas 202 dengan pesan seragam", async () => {
    const { data } = await apiFetch<{ message: string }>(
      "/auth/resend-verification",
      {
        method: "POST",
        body: { email: "nabila@example.com" },
      },
    );

    expect(data.message).toContain("Jika alamat itu terdaftar");
  });

  it("A-04 pada email yang dibatasi membawa Retry-After", async () => {
    const error = await apiFetch("/auth/resend-verification", {
      method: "POST",
      body: { email: RATE_LIMITED_EMAIL },
    }).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
      retryAfter: 42,
    });
  });

  it("A-08 membalas 202 dengan pesan seragam", async () => {
    const { data } = await apiFetch<{ message: string }>(
      "/auth/forgot-password",
      {
        method: "POST",
        body: { email: "nabila@example.com" },
      },
    );

    expect(data.message).toBe(
      "Jika alamat itu terdaftar, kami telah mengirim tautan pengaturan ulang.",
    );
  });

  it("A-08 pada email yang dibatasi membawa Retry-After", async () => {
    const error = await apiFetch("/auth/forgot-password", {
      method: "POST",
      body: { email: RATE_LIMITED_EMAIL },
    }).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
      retryAfter: 3600,
    });
  });

  it("A-09 token sah mengembalikan reset tanpa sesi", async () => {
    await expect(
      apiFetch("/auth/reset-password", {
        method: "POST",
        body: { token: MOCK_RESET_TOKEN, newPassword: "Baru#2026" },
      }),
    ).resolves.toEqual({ data: { reset: true } });
  });

  it("A-09 token tidak sah menjadi 400 TOKEN_INVALID_OR_EXPIRED", async () => {
    const error = await apiFetch("/auth/reset-password", {
      method: "POST",
      body: { token: "x".repeat(43), newPassword: "Baru#2026" },
    }).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: "TOKEN_INVALID_OR_EXPIRED",
    });
  });

  it("A-42 deret 7 hari tanpa celah dan urut naik", async () => {
    const { data } = await apiFetch<DailySignupsFixture>(
      "/admin/analytics/daily-signups",
      { query: { days: 7 } },
    );

    const dates = data.series.map((point) => point.date);

    expect(dates).toHaveLength(7);
    expect(dates).toEqual([...dates].sort());
    expect(dates.at(-1)).toBe(DAILY_END_DATE);
    expect(data.range).toEqual({
      from: dates[0],
      to: DAILY_END_DATE,
      timezone: "Asia/Jakarta",
    });
    expect(data.totals.newStudents).toBe(
      data.series.reduce((total, point) => total + point.students, 0),
    );
  });

  it("A-42 menolak days di luar 7/30/90 dengan 422 VALIDATION_FAILED", async () => {
    const error = await apiFetch("/admin/analytics/daily-signups", {
      query: { days: 14 },
    }).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);

    if (!(error instanceof ApiError)) {
      throw new Error("Galat bukan ApiError.");
    }

    expect(error.status).toBe(422);
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.details[0]).toEqual({
      field: "days",
      code: "invalid_format",
      message: "Rentang hari harus 7, 30, atau 90",
    });
  });
});

describe("handler pendaftaran A-15/A-16/A-18", () => {
  const SEMINAR_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const WORKSHOP_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const KEPANITIAAN_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

  function openWorkshop(): EventDetailFixture {
    const workshop = EVENT_DETAILS.find((item) => item.id === WORKSHOP_ID);

    if (!workshop) {
      throw new Error("Fixture workshop tidak ada.");
    }

    return { ...workshop, displayStatus: "OPEN", currentRegistered: 39 };
  }

  it("A-15 mendaftar satu klik membalas 201 REGISTERED dan muncul di A-16", async () => {
    const created = await apiFetch<StudentRegistrationFixture>(
      `/events/${SEMINAR_ID}/registrations`,
      { method: "POST", body: {} },
    );

    expect(created.data.status).toBe("REGISTERED");
    expect(created.data.event.id).toBe(SEMINAR_ID);
    expect(created.data.id).toBe(MOCK_REGISTRATION_ID);

    const list = await apiFetch<StudentRegistrationFixture[]>(
      "/student/registrations",
      { query: { eventId: SEMINAR_ID } },
    );

    expect(list.data).toHaveLength(1);
    expect(list.meta?.counts).toEqual({
      all: 1,
      PENDING: 0,
      REGISTERED: 1,
      REJECTED: 0,
      CANCELLED: 0,
    });
  });

  it("A-15 acara dengan seleksi dan form membalas 201 PENDING", async () => {
    seedMockEventDetail(openWorkshop());

    const { data } = await apiFetch<StudentRegistrationFixture>(
      `/events/${WORKSHOP_ID}/registrations`,
      {
        method: "POST",
        body: {
          dynamicFormResponses: {
            motivasi: "Ingin belajar desain poster.",
            perangkat: "Laptop pribadi",
          },
        },
      },
    );

    expect(data.status).toBe("PENDING");
    expect(data.dynamicFormResponses).toEqual({
      motivasi: "Ingin belajar desain poster.",
      perangkat: "Laptop pribadi",
    });
  });

  it("A-15 form tidak lengkap menjadi 422 ANSWER_INVALID", async () => {
    seedMockEventDetail(openWorkshop());

    const error = await apiFetch(`/events/${WORKSHOP_ID}/registrations`, {
      method: "POST",
      body: { dynamicFormResponses: {} },
    }).catch((value: unknown) => value);

    expect(error).toBeInstanceOf(ApiError);

    if (!(error instanceof ApiError)) {
      throw new Error("Galat bukan ApiError.");
    }

    expect(error.status).toBe(422);
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.details[0]).toMatchObject({
      field: "dynamicFormResponses.motivasi",
      code: "ANSWER_INVALID",
      message: "Wajib diisi",
    });
  });

  it("A-15 kuota penuh menjadi 409 QUOTA_FULL", async () => {
    const error = await apiFetch(`/events/${WORKSHOP_ID}/registrations`, {
      method: "POST",
      body: {},
    }).catch((value: unknown) => value);

    expect(error).toMatchObject({ status: 409, code: "QUOTA_FULL" });
  });

  it("A-15 pendaftaran ganda menjadi 409 ALREADY_REGISTERED", async () => {
    await apiFetch(`/events/${SEMINAR_ID}/registrations`, {
      method: "POST",
      body: {},
    });

    const error = await apiFetch(`/events/${SEMINAR_ID}/registrations`, {
      method: "POST",
      body: {},
    }).catch((value: unknown) => value);

    expect(error).toMatchObject({ status: 409, code: "ALREADY_REGISTERED" });
  });

  it("A-15 pendaftaran ditutup dan acara batal memakai kode 409 kontrak", async () => {
    const closed = await apiFetch(`/events/${KEPANITIAAN_ID}/registrations`, {
      method: "POST",
      body: {},
    }).catch((value: unknown) => value);

    expect(closed).toMatchObject({
      status: 409,
      code: "REGISTRATION_CLOSED",
    });

    seedMockEventDetail({
      ...openWorkshop(),
      status: "CANCELLED",
      displayStatus: "CANCELLED",
    });

    const cancelled = await apiFetch(`/events/${WORKSHOP_ID}/registrations`, {
      method: "POST",
      body: {},
    }).catch((value: unknown) => value);

    expect(cancelled).toMatchObject({ status: 409, code: "EVENT_CANCELLED" });
  });

  it("A-16 menyaring status REGISTERED termasuk ATTENDED", async () => {
    seedMockRegistration(studentRegistrationFixture(SEMINAR_ID, "ATTENDED"));

    const list = await apiFetch<StudentRegistrationFixture[]>(
      "/student/registrations",
      { query: { status: "REGISTERED" } },
    );

    expect(list.data).toHaveLength(1);
    expect(list.data[0]?.status).toBe("ATTENDED");
  });

  it("A-17 tiket tersedia untuk REGISTERED dengan kode RT- dan data peserta", async () => {
    seedMockRegistration(studentRegistrationFixture(SEMINAR_ID, "REGISTERED"));

    const { data } = await apiFetch<TicketDetailFixture>(
      `/student/registrations/${MOCK_REGISTRATION_ID}`,
    );

    expect(data.event.id).toBe(SEMINAR_ID);
    expect(data.student).toEqual({
      fullName: STUDENT_ACCOUNT.displayName,
      nim: MOCK_STUDENT_NIM,
    });
    expect(data.ticket).toEqual({
      code: mockTicketCode(MOCK_REGISTRATION_ID),
      available: true,
    });
  });

  it("A-17 tiket belum tersedia untuk PENDING", async () => {
    seedMockRegistration(studentRegistrationFixture(SEMINAR_ID, "PENDING"));

    const { data } = await apiFetch<TicketDetailFixture>(
      `/student/registrations/${MOCK_REGISTRATION_ID}`,
    );

    expect(data.ticket).toEqual({ code: null, available: false });
  });

  it("A-17 acara dibatalkan membuat tiket tidak berlaku", async () => {
    const registration = studentRegistrationFixture(SEMINAR_ID, "REGISTERED");

    seedMockRegistration({
      ...registration,
      event: {
        ...registration.event,
        status: "CANCELLED",
        displayStatus: "CANCELLED",
        cancellationReason: "Ruangan dipakai untuk kegiatan lain.",
      },
    });

    const { data } = await apiFetch<TicketDetailFixture>(
      `/student/registrations/${MOCK_REGISTRATION_ID}`,
    );

    expect(data.ticket).toEqual({ code: null, available: false });
    expect(data.event.cancellationReason).toBe(
      "Ruangan dipakai untuk kegiatan lain.",
    );
  });

  it("A-17 pendaftaran tidak dikenal menjadi 404 NOT_FOUND", async () => {
    const error = await apiFetch(
      "/student/registrations/99999999-9999-4999-8999-999999999999",
    ).catch((value: unknown) => value);

    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("A-18 membatalkan pendaftaran dan mengosongkan filter REGISTERED", async () => {
    await apiFetch(`/events/${SEMINAR_ID}/registrations`, {
      method: "POST",
      body: {},
    });

    const { data } = await apiFetch<StudentRegistrationFixture>(
      `/student/registrations/${MOCK_REGISTRATION_ID}/cancel`,
      { method: "POST" },
    );

    expect(data.status).toBe("CANCELLED");
    expect(data.cancelledAt).toBeTruthy();

    const registered = await apiFetch<StudentRegistrationFixture[]>(
      "/student/registrations",
      { query: { status: "REGISTERED" } },
    );

    expect(registered.data).toEqual([]);

    const error = await apiFetch(
      `/student/registrations/${MOCK_REGISTRATION_ID}/cancel`,
      { method: "POST" },
    ).catch((value: unknown) => value);

    expect(error).toMatchObject({
      status: 409,
      code: "REGISTRATION_NOT_CANCELLABLE",
    });
  });

  it("A-18 pendaftaran tidak dikenal menjadi 404 NOT_FOUND", async () => {
    const error = await apiFetch(
      "/student/registrations/99999999-9999-4999-8999-999999999999/cancel",
      { method: "POST" },
    ).catch((value: unknown) => value);

    expect(error).toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});

describe("handler profil A-13/A-14 dan ubah kata sandi A-10", () => {
  it("A-13 mengembalikan profil mahasiswa dengan email hanya baca", async () => {
    const { data } = await apiFetch<StudentProfileFixture>("/student/profile");

    expect(data).toEqual(STUDENT_PROFILE);
  });

  it("A-14 memperbarui nama dan menghapus NIM dengan string kosong", async () => {
    const { data } = await apiFetch<StudentProfileFixture>("/student/profile", {
      method: "PATCH",
      body: { fullName: "Nabila Rahma Putri", nim: "" },
    });

    expect(data.fullName).toBe("Nabila Rahma Putri");
    expect(data.nim).toBeNull();

    const again = await apiFetch<StudentProfileFixture>("/student/profile");

    expect(again.data).toEqual(data);
  });

  it("A-14 nama kosong menjadi 422 pada field fullName", async () => {
    const error = await apiFetch("/student/profile", {
      method: "PATCH",
      body: { fullName: "   " },
    }).catch((value: unknown) => value);

    expect(error).toMatchObject({ status: 422, code: "VALIDATION_FAILED" });
    expect((error as { details?: unknown[] }).details).toEqual([
      expect.objectContaining({ field: "fullName", code: "too_small" }),
    ]);
  });

  it("A-10 kata sandi lama salah menjadi 422 CURRENT_PASSWORD_INCORRECT", async () => {
    const error = await apiFetch("/auth/change-password", {
      method: "POST",
      body: { currentPassword: "Salah#2026", newPassword: "Baru#2026" },
    }).catch((value: unknown) => value);

    expect(error).toMatchObject({ status: 422, code: "VALIDATION_FAILED" });
    expect((error as { details?: unknown[] }).details).toEqual([
      expect.objectContaining({
        field: "currentPassword",
        code: "CURRENT_PASSWORD_INCORRECT",
      }),
    ]);
  });

  it("A-10 kata sandi baru sama dengan lama ditolak PASSWORD_POLICY", async () => {
    const error = await apiFetch("/auth/change-password", {
      method: "POST",
      body: { currentPassword: MOCK_PASSWORD, newPassword: MOCK_PASSWORD },
    }).catch((value: unknown) => value);

    expect(error).toMatchObject({ status: 422, code: "PASSWORD_POLICY" });
  });

  it("A-10 sukses membalas changed true", async () => {
    const { data } = await apiFetch<{ changed: true }>(
      "/auth/change-password",
      {
        method: "POST",
        body: { currentPassword: MOCK_PASSWORD, newPassword: "Baru#2026" },
      },
    );

    expect(data).toEqual({ changed: true });
  });

  it("A-06 keluar membalas 204 tanpa isi", async () => {
    const response = await apiFetch("/auth/logout", { method: "POST" });

    expect(response.data).toBeUndefined();
  });
});
