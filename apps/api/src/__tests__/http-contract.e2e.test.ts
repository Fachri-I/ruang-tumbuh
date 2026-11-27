import "reflect-metadata";
import { createHash, randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import fastifyCookie from "@fastify/cookie";
import {
  admins,
  emailVerificationTokens,
  eventRegistrations,
  events,
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
  passwordResetTokens,
  students,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import argon2 from "argon2";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppModule } from "../app.module.js";
import { DB, type DbConnection } from "../common/db/db.module.js";
import { SessionService } from "../common/auth/session.service.js";
import { REDIS, type RedisClient } from "../common/redis/redis.types.js";
import {
  addDays,
  jakartaDate,
} from "../modules/admin-analytics/jakarta-date.js";
import { StorageService } from "../modules/uploads/storage.service.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET_PUBLIC =
  process.env.JWT_SECRET_PUBLIC ?? "e2e-public-secret-0123456789abcdef";
process.env.JWT_SECRET_ADMIN =
  process.env.JWT_SECRET_ADMIN ?? "e2e-admin-secret-0123456789abcdef";
process.env.ADMIN_HOST = "admin.localhost";
process.env.OPENAPI_ENABLED = "true";
process.env.WEB_ORIGIN = "http://localhost:3000";
process.env.ADMIN_ORIGIN = "http://admin.localhost:3000";
process.env.S3_ENDPOINT = process.env.S3_ENDPOINT ?? "http://localhost:9000";
process.env.S3_ACCESS_KEY_ID = process.env.S3_ACCESS_KEY_ID ?? "minioadmin";
process.env.S3_SECRET_ACCESS_KEY =
  process.env.S3_SECRET_ACCESS_KEY ?? "minioadmin";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

if (TEST_DATABASE_URL) {
  process.env.DATABASE_URL = TEST_DATABASE_URL;
}

const integration = TEST_DATABASE_URL ? describe : describe.skip;
const PREFIX = "it-w3-12-http-";
const PASSWORD = "Tumbuh#2026";
const DAY = 86_400_000;

interface InjectedResponse {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
  json: () => Record<string, unknown>;
}

interface ErrorBody {
  error: { code: string; message: string; requestId: string };
}

interface InjectOptions {
  host?: string;
  cookie?: string;
  origin?: string;
  payload?: unknown;
}

function errorCode(response: InjectedResponse): string {
  return (response.json() as unknown as ErrorBody).error.code;
}

/**
 * W3-12: uji kontrak HTTP nyata lewat Fastify `inject()` (tanpa membuka port).
 * Setiap endpoint A-01..A-43 diuji minimal satu jalur sukses beserta amplop,
 * kode status, `requestId`, pemisahan host, dan field yang tidak boleh bocor.
 * A-42 belum diimplementasikan (W3-09 ditunda atas keputusan pemilik produk),
 * sehingga sengaja tidak diuji di sini.
 */
integration("kontrak HTTP A-01..A-43 (Fastify inject)", () => {
  let app: NestFastifyApplication;
  let connection: DbConnection;
  let storage: StorageService;

  let studentId: string;
  let studentEmail: string;
  let studentBId: string;
  let studentCId: string;
  let unverifiedStudentId: string;
  let approvedOrgId: string;
  let pendingOrgId: string;
  let pendingOrgEmail: string;
  let adminId: string;
  let adminEmail: string;
  let publishedEventId: string;
  let selectionEventId: string;

  let studentCookie: string;
  let studentBCookie: string;
  let studentCCookie: string;
  let unverifiedStudentCookie: string;
  let approvedOrgCookie: string;
  let pendingOrgCookie: string;
  let adminCookie: string;
  let studentAdminCookie: string;

  let verificationId: string;
  let verificationDocumentId: string;

  beforeAll(async () => {
    app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter({ genReqId: () => randomUUID() }),
      { logger: false },
    );
    await app.register(fastifyCookie as never);
    app.setGlobalPrefix("api/v1");
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    connection = app.get<DbConnection>(DB);
    storage = app.get(StorageService);

    const passwordHash = await argon2.hash(PASSWORD);

    const [student] = await connection.db
      .insert(students)
      .values({
        email: `${PREFIX}student-${randomUUID()}@gmail.com`,
        passwordHash,
        fullName: "Mahasiswa Kontrak HTTP",
        nim: "2206012345",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id, email: students.email });
    studentId = student!.id;
    studentEmail = student!.email;

    const studentsExtra = await connection.db
      .insert(students)
      .values(
        Array.from({ length: 2 }, () => ({
          email: `${PREFIX}student-${randomUUID()}@gmail.com`,
          passwordHash,
          fullName: "Mahasiswa Pendaftar",
          emailVerifiedAt: new Date(),
        })),
      )
      .returning({ id: students.id });
    studentBId = studentsExtra[0]!.id;
    studentCId = studentsExtra[1]!.id;

    const [unverified] = await connection.db
      .insert(students)
      .values({
        email: `${PREFIX}unverified-${randomUUID()}@gmail.com`,
        passwordHash,
        fullName: "Mahasiswa Belum Verifikasi",
        emailVerifiedAt: null,
      })
      .returning({ id: students.id });
    unverifiedStudentId = unverified!.id;

    const [approvedOrg] = await connection.db
      .insert(organizations)
      .values({
        email: `${PREFIX}org-${randomUUID()}@walisongo.ac.id`,
        passwordHash,
        name: "HIMTI Kontrak HTTP",
        verificationStatus: "APPROVED",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: organizations.id });
    approvedOrgId = approvedOrg!.id;

    const [pendingOrg] = await connection.db
      .insert(organizations)
      .values({
        email: `${PREFIX}pending-${randomUUID()}@walisongo.ac.id`,
        passwordHash,
        name: "Organisasi Belum Disetujui",
        verificationStatus: "PENDING",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: organizations.id, email: organizations.email });
    pendingOrgId = pendingOrg!.id;
    pendingOrgEmail = pendingOrg!.email;

    const [admin] = await connection.db
      .insert(admins)
      .values({
        email: `${PREFIX}admin-${randomUUID()}@ruangtumbuh.local`,
        passwordHash,
        fullName: "Admin Kontrak HTTP",
      })
      .returning({ id: admins.id, email: admins.email });
    adminId = admin!.id;
    adminEmail = admin!.email;

    const [publishedEvent] = await connection.db
      .insert(events)
      .values({
        organizerId: approvedOrgId,
        title: "Seminar Kontrak HTTP",
        category: "SEMINAR",
        location: "Auditorium",
        description: "Deskripsi **markdown** acara.",
        eventDate: new Date(Date.now() + 14 * DAY),
        registrationDeadline: new Date(Date.now() + 7 * DAY),
        maxQuota: 50,
        status: "PUBLISHED",
        publishedAt: new Date(),
      })
      .returning({ id: events.id });
    publishedEventId = publishedEvent!.id;

    const [selectionEvent] = await connection.db
      .insert(events)
      .values({
        organizerId: approvedOrgId,
        title: "Workshop Seleksi Kontrak HTTP",
        category: "WORKSHOP",
        location: "Lab Komputer",
        description: "Acara dengan seleksi peserta.",
        eventDate: new Date(Date.now() + 20 * DAY),
        registrationDeadline: new Date(Date.now() + 10 * DAY),
        maxQuota: 10,
        requiresSelection: true,
        status: "PUBLISHED",
        publishedAt: new Date(),
      })
      .returning({ id: events.id });
    selectionEventId = selectionEvent!.id;

    const sessions = app.get(SessionService);

    async function sessionCookie(
      id: string,
      accountType: "STUDENT" | "ORGANIZER" | "ADMIN",
      role: "STUDENT" | "ORGANIZER" | "SUPER_ADMIN",
      kind: "public" | "admin",
    ): Promise<string> {
      const issued = await sessions.issue(
        { id, accountType, role, passwordChangedAt: null },
        kind,
      );
      return `${issued.cookieName}=${issued.token}`;
    }

    studentCookie = await sessionCookie(
      studentId,
      "STUDENT",
      "STUDENT",
      "public",
    );
    studentBCookie = await sessionCookie(
      studentBId,
      "STUDENT",
      "STUDENT",
      "public",
    );
    studentCCookie = await sessionCookie(
      studentCId,
      "STUDENT",
      "STUDENT",
      "public",
    );
    unverifiedStudentCookie = await sessionCookie(
      unverifiedStudentId,
      "STUDENT",
      "STUDENT",
      "public",
    );
    approvedOrgCookie = await sessionCookie(
      approvedOrgId,
      "ORGANIZER",
      "ORGANIZER",
      "public",
    );
    pendingOrgCookie = await sessionCookie(
      pendingOrgId,
      "ORGANIZER",
      "ORGANIZER",
      "public",
    );
    adminCookie = await sessionCookie(adminId, "ADMIN", "SUPER_ADMIN", "admin");
    // Sesi berjenis admin dengan peran mahasiswa untuk menguji `RolesGuard`.
    studentAdminCookie = await sessionCookie(
      studentId,
      "STUDENT",
      "STUDENT",
      "admin",
    );
  });

  afterAll(async () => {
    if (connection) {
      const orgRows = await connection.db
        .select({ id: organizations.id })
        .from(organizations)
        .where(like(organizations.email, `${PREFIX}%`));
      const studentRows = await connection.db
        .select({ id: students.id })
        .from(students)
        .where(like(students.email, `${PREFIX}%`));
      const adminRows = await connection.db
        .select({ id: admins.id })
        .from(admins)
        .where(like(admins.email, `${PREFIX}%`));

      const orgIds = orgRows.map((row) => row.id);
      const studentIds = studentRows.map((row) => row.id);
      const adminIds = adminRows.map((row) => row.id);
      const accountIds = [...orgIds, ...studentIds, ...adminIds];

      if (accountIds.length > 0) {
        await connection.db
          .delete(emailVerificationTokens)
          .where(inArray(emailVerificationTokens.accountId, accountIds));
        await connection.db
          .delete(passwordResetTokens)
          .where(inArray(passwordResetTokens.accountId, accountIds));
      }

      if (orgIds.length > 0) {
        const verificationRows = await connection.db
          .select({ id: organizationVerifications.id })
          .from(organizationVerifications)
          .where(inArray(organizationVerifications.organizationId, orgIds));
        const verificationIds = verificationRows.map((row) => row.id);

        if (verificationIds.length > 0) {
          await connection.db
            .delete(organizationVerificationDocuments)
            .where(
              inArray(
                organizationVerificationDocuments.verificationId,
                verificationIds,
              ),
            );
          await connection.db
            .delete(organizationVerifications)
            .where(inArray(organizationVerifications.id, verificationIds));
        }

        const eventRows = await connection.db
          .select({ id: events.id })
          .from(events)
          .where(inArray(events.organizerId, orgIds));
        const eventIds = eventRows.map((row) => row.id);

        if (eventIds.length > 0) {
          await connection.db
            .delete(eventRegistrations)
            .where(inArray(eventRegistrations.eventId, eventIds));
          await connection.db
            .delete(events)
            .where(inArray(events.id, eventIds));
        }
      }

      if (studentIds.length > 0) {
        await connection.db
          .delete(eventRegistrations)
          .where(inArray(eventRegistrations.studentId, studentIds));
        await connection.db
          .delete(students)
          .where(inArray(students.id, studentIds));
      }

      if (orgIds.length > 0) {
        await connection.db
          .delete(organizations)
          .where(inArray(organizations.id, orgIds));
      }

      if (adminIds.length > 0) {
        await connection.db.delete(admins).where(inArray(admins.id, adminIds));
      }
    }

    await app?.close();
  });

  function inject(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    options: InjectOptions = {},
  ): Promise<InjectedResponse> {
    const host = options.host ?? "localhost";
    const headers: Record<string, string> = { host };

    if (options.cookie) {
      headers.cookie = options.cookie;
    }

    if (options.origin) {
      headers.origin = options.origin;
    }

    return app.inject({
      method,
      url,
      headers,
      payload: options.payload as never,
    }) as unknown as Promise<InjectedResponse>;
  }

  function publicInject(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    options: Omit<InjectOptions, "host"> = {},
  ): Promise<InjectedResponse> {
    return inject(method, url, {
      ...options,
      origin: options.origin ?? "http://localhost:3000",
    });
  }

  function adminInject(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    options: Omit<InjectOptions, "host"> = {},
  ): Promise<InjectedResponse> {
    return inject(method, url, {
      ...options,
      host: "admin.localhost",
      origin: options.origin ?? "http://admin.localhost:3000",
    });
  }

  it("A-43 /health membalas amplop data", async () => {
    const response = await inject("GET", "/api/v1/health");

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: { status: "ok" } });
  });

  it("A-11 katalog membalas data dan meta tanpa kolom internal", async () => {
    const response = await inject("GET", "/api/v1/events");
    const body = response.json() as {
      data: Array<Record<string, unknown>>;
      meta: Record<string, unknown>;
    };

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.meta).toBeDefined();

    const item = body.data.find((row) => row.id === publishedEventId);
    expect(item).toMatchObject({
      id: publishedEventId,
      title: "Seminar Kontrak HTTP",
      currentRegistered: 0,
    });
    expect(item).not.toHaveProperty("organizerId");
    expect(item).not.toHaveProperty("posterKey");
    expect(item).not.toHaveProperty("deletedAt");
  });

  it("A-12 detail acara membalas kontrak dan 404 untuk ID tak dikenal", async () => {
    const detail = await inject("GET", `/api/v1/events/${publishedEventId}`);
    const body = detail.json() as { data: Record<string, unknown> };

    expect(detail.statusCode).toBe(200);
    expect(body.data).toMatchObject({
      id: publishedEventId,
      description: "Deskripsi **markdown** acara.",
    });
    expect(body.data).not.toHaveProperty("organizerId");

    const missing = await inject("GET", `/api/v1/events/${randomUUID()}`);
    const missingBody = missing.json() as unknown as ErrorBody;

    expect(missing.statusCode).toBe(404);
    expect(missingBody.error.code).toBe("NOT_FOUND");
    expect(missingBody.error.requestId).toBeTruthy();
  });

  it("A-07 tanpa sesi 401 UNAUTHENTICATED dan dengan sesi membalas Account tanpa hash", async () => {
    const anonymous = await inject("GET", "/api/v1/auth/me");
    expect(anonymous.statusCode).toBe(401);
    expect(errorCode(anonymous)).toBe("UNAUTHENTICATED");

    const authenticated = await inject("GET", "/api/v1/auth/me", {
      cookie: studentCookie,
    });
    const body = authenticated.json() as { data: Record<string, unknown> };

    expect(authenticated.statusCode).toBe(200);
    expect(body.data).toMatchObject({
      id: studentId,
      accountType: "STUDENT",
      emailVerified: true,
    });
    expect(body.data).not.toHaveProperty("passwordHash");
    expect(body.data).not.toHaveProperty("deletedAt");
  });

  it("A-05 login menolak field asing 422 dan kredensial salah 401", async () => {
    const unknownKey = await publicInject("POST", "/api/v1/auth/login", {
      payload: { email: "nabila@example.com", password: PASSWORD, admin: true },
    });
    const unknownBody = unknownKey.json() as unknown as {
      error: { code: string; details: Array<{ code: string }> };
    };

    expect(unknownKey.statusCode).toBe(422);
    expect(unknownBody.error.code).toBe("VALIDATION_FAILED");
    expect(unknownBody.error.details[0]?.code).toBe("unrecognized_key");

    const wrongPassword = await publicInject("POST", "/api/v1/auth/login", {
      payload: {
        email: `${PREFIX}student-unknown@gmail.com`,
        password: "Salah#2026",
      },
    });
    expect(wrongPassword.statusCode).toBe(401);
    expect(errorCode(wrongPassword)).toBe("INVALID_CREDENTIALS");
  });

  it("A-05 login benar menyetel cookie HttpOnly", async () => {
    const response = await publicInject("POST", "/api/v1/auth/login", {
      payload: { email: studentEmail, password: PASSWORD },
    });
    const setCookie = response.headers["set-cookie"];
    const cookieText = Array.isArray(setCookie)
      ? setCookie.join(";")
      : setCookie;

    expect(response.statusCode).toBe(200);
    expect(
      (response.json() as { data: { account: { id: string } } }).data.account
        .id,
    ).toBe(studentId);
    expect(cookieText).toContain("rt_session=");
    expect(cookieText).toContain("HttpOnly");
  });

  it("A-01 email duplikat dibalas 409 EMAIL_TAKEN dan sign up baru 201", async () => {
    const duplicate = await publicInject(
      "POST",
      "/api/v1/auth/signup/student",
      {
        payload: {
          email: studentEmail,
          password: PASSWORD,
          fullName: "Mahasiswa Duplikat",
        },
      },
    );
    expect(duplicate.statusCode).toBe(409);
    expect(errorCode(duplicate)).toBe("EMAIL_TAKEN");

    const created = await publicInject("POST", "/api/v1/auth/signup/student", {
      payload: {
        email: `${PREFIX}signup-${randomUUID()}@gmail.com`,
        password: PASSWORD,
        fullName: "Mahasiswa Baru",
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      data: { accountType: "STUDENT", emailVerificationSent: true },
    });
  });

  it("A-02 sign up penyelenggara 201 dan domain publik ditolak 422", async () => {
    const created = await publicInject(
      "POST",
      "/api/v1/auth/signup/organizer",
      {
        payload: {
          name: "Organisasi Baru",
          email: `${PREFIX}new-org-${randomUUID()}@walisongo.ac.id`,
          password: PASSWORD,
        },
      },
    );
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      data: { accountType: "ORGANIZER", emailVerificationSent: true },
    });

    const publicDomain = await publicInject(
      "POST",
      "/api/v1/auth/signup/organizer",
      {
        payload: {
          name: "Organisasi Gmail",
          email: `${PREFIX}new-org-${randomUUID()}@gmail.com`,
          password: PASSWORD,
        },
      },
    );
    expect(publicDomain.statusCode).toBe(422);
    expect(errorCode(publicDomain)).toBe("VALIDATION_FAILED");
  });

  it("A-03 token verifikasi email yang sah membalas 200", async () => {
    const [target] = await connection.db
      .insert(students)
      .values({
        email: `${PREFIX}verify-${randomUUID()}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Mahasiswa Verifikasi",
        emailVerifiedAt: null,
      })
      .returning({ id: students.id });
    const token = `verify-${randomUUID()}`;

    await connection.db.insert(emailVerificationTokens).values({
      accountType: "STUDENT",
      accountId: target!.id,
      tokenHash: createHash("sha256").update(token, "utf8").digest("hex"),
      expiresAt: new Date(Date.now() + DAY),
    });

    const response = await publicInject("POST", "/api/v1/auth/verify-email", {
      payload: { token },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      data: { accountType: "STUDENT", verified: true },
    });
  });

  it("A-04 resend verifikasi membalas 202 dengan pesan seragam", async () => {
    const response = await publicInject(
      "POST",
      "/api/v1/auth/resend-verification",
      { payload: { email: studentEmail } },
    );

    expect(response.statusCode).toBe(202);
    expect(
      (response.json() as { data: { message: string } }).data.message,
    ).toBeTruthy();
  });

  it("A-08 lupa kata sandi membalas 202 dengan pesan seragam", async () => {
    const response = await publicInject(
      "POST",
      "/api/v1/auth/forgot-password",
      { payload: { email: studentEmail } },
    );

    expect(response.statusCode).toBe(202);
    expect(
      (response.json() as { data: { message: string } }).data.message,
    ).toBeTruthy();
  });

  it("A-09 reset kata sandi dengan token sah membalas 200", async () => {
    const [target] = await connection.db
      .insert(students)
      .values({
        email: `${PREFIX}reset-${randomUUID()}@gmail.com`,
        passwordHash: await argon2.hash(PASSWORD),
        fullName: "Mahasiswa Reset",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id });
    const token = `reset-${randomUUID()}`;

    await connection.db.insert(passwordResetTokens).values({
      accountType: "STUDENT",
      accountId: target!.id,
      tokenHash: createHash("sha256").update(token, "utf8").digest("hex"),
      expiresAt: new Date(Date.now() + DAY),
    });

    const response = await publicInject("POST", "/api/v1/auth/reset-password", {
      payload: { token, newPassword: "Tumbuh#2028" },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: { reset: true } });
  });

  it("A-10 ubah kata sandi membalas 200 dan menerbitkan sesi baru", async () => {
    const passwordHash = await argon2.hash(PASSWORD);
    const [target] = await connection.db
      .insert(students)
      .values({
        email: `${PREFIX}change-${randomUUID()}@gmail.com`,
        passwordHash,
        fullName: "Mahasiswa Ubah Sandi",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id });

    const sessions = app.get(SessionService);
    const issued = await sessions.issue(
      {
        id: target!.id,
        accountType: "STUDENT",
        role: "STUDENT",
        passwordChangedAt: null,
      },
      "public",
    );

    const response = await publicInject(
      "POST",
      "/api/v1/auth/change-password",
      {
        cookie: `${issued.cookieName}=${issued.token}`,
        payload: {
          currentPassword: PASSWORD,
          newPassword: "Tumbuh#2029",
        },
      },
    );
    const setCookie = response.headers["set-cookie"];
    const cookieText = Array.isArray(setCookie)
      ? setCookie.join(";")
      : setCookie;

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ data: { changed: true } });
    expect(cookieText).toContain("rt_session=");
  });

  it("A-06 dan A-36 logout idempoten membalas 204", async () => {
    const publicLogout = await publicInject("POST", "/api/v1/auth/logout");
    expect(publicLogout.statusCode).toBe(204);

    const adminLogout = await adminInject("POST", "/api/v1/admin/auth/logout");
    expect(adminLogout.statusCode).toBe(204);
  });

  it("A-35 login admin 200 dan A-37 me mengembalikan SUPER_ADMIN", async () => {
    const login = await adminInject("POST", "/api/v1/admin/auth/login", {
      payload: { email: adminEmail, password: PASSWORD },
    });
    const setCookie = login.headers["set-cookie"];
    const cookieText = Array.isArray(setCookie)
      ? setCookie.join(";")
      : setCookie;

    expect(login.statusCode).toBe(200);
    expect(
      (login.json() as { data: { account: { role: string } } }).data.account
        .role,
    ).toBe("SUPER_ADMIN");
    expect(cookieText).toContain("rt_admin=");

    const me = await adminInject("GET", "/api/v1/admin/auth/me", {
      cookie: adminCookie,
    });
    expect(me.statusCode).toBe(200);
    expect(
      (me.json() as { data: { accountType: string; role: string } }).data,
    ).toMatchObject({ accountType: "ADMIN", role: "SUPER_ADMIN" });
  });

  it("rute admin 404 di host publik dan token admin tidak sah di host publik", async () => {
    const publicHost = await inject("GET", "/api/v1/admin/verifications");
    expect(publicHost.statusCode).toBe(404);

    const adminHostWithoutSession = await adminInject(
      "GET",
      "/api/v1/admin/verifications",
    );
    expect(adminHostWithoutSession.statusCode).toBe(401);

    const adminTokenOnPublic = await inject("GET", "/api/v1/auth/me", {
      cookie: adminCookie,
    });
    expect(adminTokenOnPublic.statusCode).toBe(401);
  });

  it("Origin yang tidak diizinkan ditolak 403 sebelum service", async () => {
    const response = await inject("POST", "/api/v1/auth/login", {
      origin: "http://evil.example",
      payload: { email: studentEmail, password: PASSWORD },
    });

    expect(response.statusCode).toBe(403);
    expect(errorCode(response)).toBe("FORBIDDEN");
  });

  it("A-19 profil penyelenggara boleh status apa pun, A-23 dashboard wajib APPROVED", async () => {
    const profile = await inject("GET", "/api/v1/organizer/profile", {
      cookie: pendingOrgCookie,
    });
    expect(profile.statusCode).toBe(200);
    expect(
      (profile.json() as { data: { verificationState: string } }).data,
    ).toMatchObject({ verificationState: "NOT_SUBMITTED" });

    const dashboard = await inject("GET", "/api/v1/organizer/dashboard", {
      cookie: pendingOrgCookie,
    });
    expect(dashboard.statusCode).toBe(403);
    expect(errorCode(dashboard)).toBe("ORGANIZER_NOT_APPROVED");

    const approvedDashboard = await inject(
      "GET",
      "/api/v1/organizer/dashboard",
      { cookie: approvedOrgCookie },
    );
    expect(approvedDashboard.statusCode).toBe(200);
  });

  it("A-13 profil mahasiswa dan A-14 ubah profil menolak field email", async () => {
    const profile = await inject("GET", "/api/v1/student/profile", {
      cookie: studentCookie,
    });
    expect(profile.statusCode).toBe(200);
    expect(
      (profile.json() as { data: Record<string, unknown> }).data,
    ).toMatchObject({ id: studentId, fullName: "Mahasiswa Kontrak HTTP" });

    const updated = await publicInject("PATCH", "/api/v1/student/profile", {
      cookie: studentCookie,
      payload: { fullName: "Nama Diperbarui", nim: "2206019999" },
    });
    expect(updated.statusCode).toBe(200);
    expect(
      (updated.json() as { data: Record<string, unknown> }).data,
    ).toMatchObject({ fullName: "Nama Diperbarui", nim: "2206019999" });

    const emailChange = await publicInject("PATCH", "/api/v1/student/profile", {
      cookie: studentCookie,
      payload: { email: "lain@example.com" },
    });
    expect(emailChange.statusCode).toBe(422);
    expect(errorCode(emailChange)).toBe("VALIDATION_FAILED");
  });

  it("A-20 ringkasan verifikasi penyelenggara belum punya pengajuan", async () => {
    const response = await inject("GET", "/api/v1/organizer/verification", {
      cookie: pendingOrgCookie,
    });

    expect(response.statusCode).toBe(200);
    expect(
      (response.json() as { data: Record<string, unknown> }).data,
    ).toMatchObject({
      verificationState: "NOT_SUBMITTED",
      emailVerified: true,
      canSubmit: true,
      current: null,
    });
  });

  it("A-21 pengajuan verifikasi 201 dan email belum terverifikasi ditolak 403", async () => {
    const [unverifiedOrg] = await connection.db
      .insert(organizations)
      .values({
        email: `${PREFIX}unverified-org-${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "Organisasi Tanpa Verifikasi Email",
        verificationStatus: "PENDING",
        emailVerifiedAt: null,
      })
      .returning({ id: organizations.id });

    const sessions = app.get(SessionService);
    const issued = await sessions.issue(
      {
        id: unverifiedOrg!.id,
        accountType: "ORGANIZER",
        role: "ORGANIZER",
        passwordChangedAt: null,
      },
      "public",
    );
    const cookie = `${issued.cookieName}=${issued.token}`;

    const rejected = await publicInject(
      "POST",
      "/api/v1/organizer/verification",
      { cookie, payload: { documents: [] } },
    );
    expect(rejected.statusCode).toBe(403);
    expect(errorCode(rejected)).toBe("EMAIL_NOT_VERIFIED");

    // Berkas sudah diunggah dan diverifikasi di jalur nyata; uji kontrak ini
    // memalsukan pemeriksaan storage agar tidak bergantung pada S3.
    vi.spyOn(storage, "verifyUploads").mockImplementation(
      async (_purpose, _organizationId, documents) =>
        documents.map((document) => ({ ...document })),
    );

    const response = await publicInject(
      "POST",
      "/api/v1/organizer/verification",
      {
        cookie: pendingOrgCookie,
        payload: {
          documents: [
            {
              objectKey: `verification/${pendingOrgId}/${randomUUID()}.pdf`,
              originalFilename: "legalitas.pdf",
              mimeType: "application/pdf",
              sizeBytes: 1024,
            },
          ],
        },
      },
    );
    const body = response.json() as {
      data: {
        id: string;
        status: string;
        documents: Array<{ id: string }>;
      };
    };

    expect(response.statusCode).toBe(201);
    expect(body.data.status).toBe("PENDING");
    expect(body.data.documents).toHaveLength(1);
    expect(body.data).not.toHaveProperty("documentKey");

    verificationId = body.data.id;
    verificationDocumentId = body.data.documents[0]!.id;
  });

  it("A-22 presign poster 200 untuk APPROVED dan 403 untuk PENDING", async () => {
    const response = await publicInject(
      "POST",
      "/api/v1/organizer/uploads/presign",
      {
        cookie: approvedOrgCookie,
        payload: {
          purpose: "POSTER",
          filename: "poster.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 1024,
        },
      },
    );
    const body = response.json() as {
      data: {
        objectKey: string;
        uploadUrl: string;
        method: string;
        headers: Record<string, string>;
        expiresAt: string;
      };
    };

    expect(response.statusCode).toBe(200);
    expect(body.data).toMatchObject({ method: "PUT" });
    expect(body.data.uploadUrl).toContain("X-Amz-Signature");
    expect(body.data.objectKey).toContain(approvedOrgId);
    expect(body.data.headers["Content-Type"]).toBe("image/jpeg");

    const rejected = await publicInject(
      "POST",
      "/api/v1/organizer/uploads/presign",
      {
        cookie: pendingOrgCookie,
        payload: {
          purpose: "POSTER",
          filename: "poster.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 1024,
        },
      },
    );
    expect(rejected.statusCode).toBe(403);
    expect(errorCode(rejected)).toBe("ORGANIZER_NOT_APPROVED");
  });

  it("A-24 daftar acara penyelenggara membalas data dan meta", async () => {
    const response = await inject("GET", "/api/v1/organizer/events", {
      cookie: approvedOrgCookie,
    });
    const body = response.json() as {
      data: Array<Record<string, unknown>>;
      meta: Record<string, unknown>;
    };

    expect(response.statusCode).toBe(200);
    expect(body.meta).toBeDefined();
    expect(body.data.some((row) => row.id === publishedEventId)).toBe(true);
    expect(body.data[0]).not.toHaveProperty("organizerId");
  });

  it("A-25 sampai A-29 alur draf, detail, ubah, terbit, lalu batal", async () => {
    const created = await publicInject("POST", "/api/v1/organizer/events", {
      cookie: approvedOrgCookie,
      payload: { title: "  Draf Kontrak HTTP  " },
    });
    const createdBody = created.json() as {
      data: { id: string; title: string; status: string };
    };

    expect(created.statusCode).toBe(201);
    expect(createdBody.data).toMatchObject({
      title: "Draf Kontrak HTTP",
      status: "DRAFT",
    });
    const eventId = createdBody.data.id;

    const detail = await inject("GET", `/api/v1/organizer/events/${eventId}`, {
      cookie: approvedOrgCookie,
    });
    expect(detail.statusCode).toBe(200);
    expect((detail.json() as { data: { id: string } }).data.id).toBe(eventId);

    const updated = await publicInject(
      "PATCH",
      `/api/v1/organizer/events/${eventId}`,
      {
        cookie: approvedOrgCookie,
        payload: {
          category: "SEMINAR",
          location: "Aula Kampus 3",
          description: "Deskripsi aman.",
          eventDate: new Date(Date.now() + 21 * DAY).toISOString(),
          registrationDeadline: new Date(Date.now() + 14 * DAY).toISOString(),
          maxQuota: 20,
        },
      },
    );
    expect(updated.statusCode).toBe(200);
    expect(
      (updated.json() as { data: { maxQuota: number } }).data.maxQuota,
    ).toBe(20);

    const published = await publicInject(
      "POST",
      `/api/v1/organizer/events/${eventId}/publish`,
      { cookie: approvedOrgCookie },
    );
    expect(published.statusCode).toBe(200);
    expect((published.json() as { data: { status: string } }).data.status).toBe(
      "PUBLISHED",
    );

    const cancelled = await publicInject(
      "POST",
      `/api/v1/organizer/events/${eventId}/cancel`,
      {
        cookie: approvedOrgCookie,
        payload: { reason: "Pembicara berhalangan hadir." },
      },
    );
    expect(cancelled.statusCode).toBe(200);
    expect(
      (cancelled.json() as { data: { event: { status: string } } }).data.event
        .status,
    ).toBe("CANCELLED");

    const draft = await publicInject("POST", "/api/v1/organizer/events", {
      cookie: approvedOrgCookie,
      payload: { title: "Draf Akan Dihapus" },
    });
    const draftId = (draft.json() as { data: { id: string } }).data.id;

    const removed = await inject(
      "DELETE",
      `/api/v1/organizer/events/${draftId}`,
      { cookie: approvedOrgCookie, origin: "http://localhost:3000" },
    );
    expect(removed.statusCode).toBe(204);
  });

  it("A-15 mendaftar 201, email belum terverifikasi 403, dan daftar ganda 409", async () => {
    const unverified = await publicInject(
      "POST",
      `/api/v1/events/${publishedEventId}/registrations`,
      {
        cookie: unverifiedStudentCookie,
        payload: {},
      },
    );
    expect(unverified.statusCode).toBe(403);
    expect(errorCode(unverified)).toBe("EMAIL_NOT_VERIFIED");

    const registered = await publicInject(
      "POST",
      `/api/v1/events/${publishedEventId}/registrations`,
      { cookie: studentCookie, payload: {} },
    );
    const body = registered.json() as {
      data: { id: string; status: string; event: { id: string } };
    };

    expect(registered.statusCode).toBe(201);
    expect(body.data).toMatchObject({
      status: "REGISTERED",
      event: { id: publishedEventId },
    });
    expect(body.data).not.toHaveProperty("studentId");

    const duplicate = await publicInject(
      "POST",
      `/api/v1/events/${publishedEventId}/registrations`,
      { cookie: studentCookie, payload: {} },
    );
    expect(duplicate.statusCode).toBe(409);
    expect(errorCode(duplicate)).toBe("ALREADY_REGISTERED");
  });

  it("A-16 riwayat pendaftaran dan A-17 detail tiket", async () => {
    const list = await inject("GET", "/api/v1/student/registrations", {
      cookie: studentCookie,
    });
    const listBody = list.json() as {
      data: Array<{ id: string; event: { id: string } }>;
      meta: Record<string, unknown>;
    };

    expect(list.statusCode).toBe(200);
    expect(listBody.meta).toBeDefined();
    const registration = listBody.data.find(
      (row) => row.event.id === publishedEventId,
    );
    expect(registration).toBeDefined();

    const detail = await inject(
      "GET",
      `/api/v1/student/registrations/${registration!.id}`,
      { cookie: studentCookie },
    );
    const detailBody = detail.json() as {
      data: {
        id: string;
        ticket: { code: string | null; available: boolean };
        student: Record<string, unknown>;
      };
    };

    expect(detail.statusCode).toBe(200);
    expect(detailBody.data.id).toBe(registration!.id);
    expect(detailBody.data.ticket).toMatchObject({ available: true });
    expect(detailBody.data.ticket.code).toBeTruthy();
    expect(detailBody.data.student).not.toHaveProperty("passwordHash");
  });

  it("A-18 membatalkan pendaftaran membalas status CANCELLED", async () => {
    const list = await inject("GET", "/api/v1/student/registrations", {
      cookie: studentCookie,
    });
    const registration = (
      list.json() as { data: Array<{ id: string; event: { id: string } }> }
    ).data.find((row) => row.event.id === publishedEventId);

    const cancelled = await publicInject(
      "POST",
      `/api/v1/student/registrations/${registration!.id}/cancel`,
      { cookie: studentCookie },
    );

    expect(cancelled.statusCode).toBe(200);
    expect((cancelled.json() as { data: { status: string } }).data.status).toBe(
      "CANCELLED",
    );
  });

  it("A-31 sampai A-34 daftar, terima, tolak, dan ekspor pendaftar", async () => {
    const registeredB = await publicInject(
      "POST",
      `/api/v1/events/${selectionEventId}/registrations`,
      { cookie: studentBCookie, payload: {} },
    );
    const registeredC = await publicInject(
      "POST",
      `/api/v1/events/${selectionEventId}/registrations`,
      { cookie: studentCCookie, payload: {} },
    );
    expect(registeredB.statusCode).toBe(201);
    expect(registeredC.statusCode).toBe(201);
    expect(
      (registeredB.json() as { data: { status: string } }).data.status,
    ).toBe("PENDING");

    const registrationB = (registeredB.json() as { data: { id: string } }).data
      .id;
    const registrationC = (registeredC.json() as { data: { id: string } }).data
      .id;

    const list = await inject(
      "GET",
      `/api/v1/organizer/events/${selectionEventId}/registrations`,
      { cookie: approvedOrgCookie },
    );
    const listBody = list.json() as {
      data: Array<{ id: string; student: Record<string, unknown> }>;
      meta: { counts: Record<string, number>; event: { id: string } };
    };

    expect(list.statusCode).toBe(200);
    expect(listBody.meta.event.id).toBe(selectionEventId);
    expect(listBody.data).toHaveLength(2);
    expect(listBody.data[0]!.student).not.toHaveProperty("passwordHash");

    const accepted = await publicInject(
      "POST",
      `/api/v1/organizer/events/${selectionEventId}/registrations/${registrationB}/accept`,
      { cookie: approvedOrgCookie },
    );
    expect(accepted.statusCode).toBe(200);
    expect((accepted.json() as { data: { status: string } }).data.status).toBe(
      "REGISTERED",
    );

    const rejected = await publicInject(
      "POST",
      `/api/v1/organizer/events/${selectionEventId}/registrations/${registrationC}/reject`,
      {
        cookie: approvedOrgCookie,
        payload: { note: "Kuota peserta terbatas." },
      },
    );
    expect(rejected.statusCode).toBe(200);
    expect((rejected.json() as { data: { status: string } }).data.status).toBe(
      "REJECTED",
    );

    const exported = await inject(
      "GET",
      `/api/v1/organizer/events/${selectionEventId}/registrations/export?format=csv`,
      { cookie: approvedOrgCookie },
    );
    const contentDisposition = exported.headers["content-disposition"];

    expect(exported.statusCode).toBe(200);
    expect(String(exported.headers["content-type"])).toContain("text/csv");
    expect(String(contentDisposition)).toContain(".csv");
    expect(exported.body).toContain("Nama");
  });

  it("A-38 sampai A-41 antrean, detail, pratinjau, dan keputusan admin", async () => {
    const queue = await adminInject("GET", "/api/v1/admin/verifications", {
      cookie: adminCookie,
    });
    const queueBody = queue.json() as {
      data: Array<Record<string, unknown>>;
      meta: Record<string, unknown>;
    };

    expect(queue.statusCode).toBe(200);
    expect(Array.isArray(queueBody.data)).toBe(true);
    expect(queueBody.meta).toBeDefined();
    expect(queueBody.data[0]).not.toHaveProperty("documentKey");

    const detail = await adminInject(
      "GET",
      `/api/v1/admin/verifications/${verificationId}`,
      { cookie: adminCookie },
    );
    const detailBody = detail.json() as {
      data: {
        id: string;
        organization: { id: string; email: string };
        documents: Array<Record<string, unknown>>;
      };
    };

    expect(detail.statusCode).toBe(200);
    expect(detailBody.data.organization).toMatchObject({
      id: pendingOrgId,
      email: pendingOrgEmail,
    });
    expect(detailBody.data.documents[0]).not.toHaveProperty("documentKey");
    expect(detailBody.data.documents[0]).not.toHaveProperty("document_key");

    const preview = await adminInject(
      "POST",
      `/api/v1/admin/verifications/${verificationId}/documents/${verificationDocumentId}/preview-url`,
      { cookie: adminCookie },
    );
    const previewBody = preview.json() as {
      data: { url: string; expiresAt: string; mimeType: string };
    };

    expect(preview.statusCode).toBe(200);
    expect(previewBody.data.url).toContain("X-Amz-Signature");
    expect(previewBody.data.mimeType).toBe("application/pdf");
    expect(previewBody.data.expiresAt).toBeTruthy();

    const decided = await adminInject(
      "POST",
      `/api/v1/admin/verifications/${verificationId}/decision`,
      { cookie: adminCookie, payload: { decision: "APPROVED" } },
    );
    const decidedBody = decided.json() as {
      data: { status: string; reviewedBy: { id: string } | null };
    };

    expect(decided.statusCode).toBe(200);
    expect(decidedBody.data.status).toBe("APPROVED");
    expect(decidedBody.data.reviewedBy?.id).toBe(adminId);

    const secondDecision = await adminInject(
      "POST",
      `/api/v1/admin/verifications/${verificationId}/decision`,
      {
        cookie: adminCookie,
        payload: { decision: "REJECTED", notes: "Ulang." },
      },
    );
    expect(secondDecision.statusCode).toBe(409);
    expect(errorCode(secondDecision)).toBe("VERIFICATION_ALREADY_DECIDED");
  });

  it("W3-17 spesifikasi OpenAPI hanya terbaca Super Admin di host admin", async () => {
    const spec = await adminInject("GET", "/api/v1/admin/openapi", {
      cookie: adminCookie,
    });
    const body = spec.json() as {
      openapi: string;
      paths: Record<string, Record<string, unknown>>;
      "x-contract": { endpointCount: number };
    };

    expect(spec.statusCode).toBe(200);
    expect(String(spec.headers["content-type"])).toContain("application/json");
    expect(body.openapi).toBe("3.1.0");
    expect(body["x-contract"].endpointCount).toBe(43);
    expect(Object.keys(body.paths)).toContain("/events");

    const anonymous = await adminInject("GET", "/api/v1/admin/openapi");
    expect(anonymous.statusCode).toBe(401);
    expect(errorCode(anonymous)).toBe("UNAUTHENTICATED");

    const publicHost = await inject("GET", "/api/v1/admin/openapi", {
      cookie: adminCookie,
    });
    expect(publicHost.statusCode).toBe(404);
    expect(errorCode(publicHost)).toBe("NOT_FOUND");
  });

  it("W3-09 A-42 analitik harian WIB hanya untuk Super Admin", async () => {
    const redis = app.get<RedisClient>(REDIS);
    const today = jakartaDate(new Date());
    await redis.del(
      `analytics:daily-signups:v1:d7:${today}`,
      `analytics:daily-signups:v1:d30:${today}`,
    );

    const response = await adminInject(
      "GET",
      "/api/v1/admin/analytics/daily-signups?days=7",
      { cookie: adminCookie },
    );
    const body = response.json() as {
      data: {
        range: { from: string; to: string; timezone: string };
        series: Array<{ date: string; students: number; organizers: number }>;
        totals: {
          newStudents: number;
          newOrganizers: number;
          totalStudents: number;
          pendingVerifications: number;
        };
      };
    };

    expect(response.statusCode).toBe(200);
    expect(body.data.range.timezone).toBe("Asia/Jakarta");
    expect(body.data.series).toHaveLength(7);

    const dates = body.data.series.map((point) => point.date);
    expect(dates[6]).toBe(jakartaDate(new Date()));
    expect(dates[0]).toBe(addDays(dates[6]!, -6));
    for (let index = 1; index < dates.length; index += 1) {
      expect(addDays(dates[index - 1]!, 1)).toBe(dates[index]);
    }

    expect(
      body.data.series.every(
        (point) =>
          Number.isInteger(point.students) &&
          Number.isInteger(point.organizers),
      ),
    ).toBe(true);
    expect(body.data.totals.newStudents).toBeGreaterThanOrEqual(4);
    expect(body.data.totals.totalStudents).toBeGreaterThanOrEqual(4);
    expect(body.data.totals.pendingVerifications).toBeGreaterThanOrEqual(0);

    const invalid = await adminInject(
      "GET",
      "/api/v1/admin/analytics/daily-signups?days=14",
      { cookie: adminCookie },
    );
    expect(invalid.statusCode).toBe(422);
    expect(errorCode(invalid)).toBe("VALIDATION_FAILED");

    const anonymous = await adminInject(
      "GET",
      "/api/v1/admin/analytics/daily-signups",
    );
    expect(anonymous.statusCode).toBe(401);
    expect(errorCode(anonymous)).toBe("UNAUTHENTICATED");

    const wrongRole = await adminInject(
      "GET",
      "/api/v1/admin/analytics/daily-signups",
      { cookie: studentAdminCookie },
    );
    expect(wrongRole.statusCode).toBe(403);
    expect(errorCode(wrongRole)).toBe("FORBIDDEN");

    const publicHost = await inject(
      "GET",
      "/api/v1/admin/analytics/daily-signups",
      { cookie: adminCookie },
    );
    expect(publicHost.statusCode).toBe(404);
    expect(errorCode(publicHost)).toBe("NOT_FOUND");
  });
});
