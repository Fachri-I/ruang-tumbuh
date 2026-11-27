import { randomUUID } from "node:crypto";
import { HttpStatus } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import {
  createDb,
  emailVerificationTokens,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SessionService } from "../../../common/auth/session.service.js";
import { createTestConfig } from "../../../common/guards/__tests__/guard-test-utils.js";
import type { RedisClient } from "../../../common/redis/redis.types.js";
import { AuthRepository } from "../auth.repository.js";
import { AuthService } from "../auth.service.js";
import {
  LOGIN_EMAIL_FAILURE_LIMIT,
  LoginThrottleService,
} from "../login-throttle.service.js";
import { PasswordService } from "../password.service.js";
import { TokenService } from "../token.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w2-07-";
const PASSWORD = "Tumbuh#2026";

class FakeRedis implements RedisClient {
  readonly values = new Map<string, string>();
  readonly ttls = new Map<string, number>();
  failing = false;

  private guard(): void {
    if (this.failing) {
      throw new Error("Redis tidak tersedia");
    }
  }

  async get(key: string): Promise<string | null> {
    this.guard();
    return this.values.get(key) ?? null;
  }

  async incr(key: string): Promise<number> {
    this.guard();
    const next = Number(this.values.get(key) ?? 0) + 1;
    this.values.set(key, String(next));
    return next;
  }

  async expire(key: string, seconds: number): Promise<number> {
    this.guard();
    this.ttls.set(key, seconds);
    return 1;
  }

  async ttl(key: string): Promise<number> {
    this.guard();
    return this.ttls.get(key) ?? -1;
  }

  async del(...keys: string[]): Promise<number> {
    this.guard();
    let removed = 0;
    for (const key of keys) {
      if (this.values.delete(key)) {
        removed += 1;
      }
      this.ttls.delete(key);
    }
    return removed;
  }

  async set(
    key: string,
    value: string,
    _token: "EX",
    seconds: number,
    _nx: "NX",
  ): Promise<"OK" | null> {
    this.guard();
    if (this.values.has(key)) {
      return null;
    }
    this.values.set(key, value);
    this.ttls.set(key, seconds);
    return "OK";
  }

  async setex(): Promise<"OK"> {
    this.guard();
    return "OK";
  }

  clear(): void {
    this.values.clear();
    this.ttls.clear();
    this.failing = false;
  }
}

/**
 * Uji login nyata terhadap PostgreSQL. Throttle memakai Redis tiruan agar
 * tidak bergantung pada container Redis; perilaku 503 diuji terpisah dengan
 * mematikan klien tiruan.
 */
const integration = TEST_DATABASE_URL ? describe : describe.skip;

integration("login A-05 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let service: AuthService;
  let redis: FakeRedis;
  let throttle: LoginThrottleService;
  let passwords: PasswordService;

  function uniqueEmail(): string {
    return `${EMAIL_PREFIX}${randomUUID()}@example.com`;
  }

  async function cleanup(): Promise<void> {
    const studentRows = await connection.db
      .select({ id: students.id })
      .from(students)
      .where(like(students.email, `${EMAIL_PREFIX}%`));
    const organizerRows = await connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    const accountIds = [...studentRows, ...organizerRows].map((row) => row.id);

    if (accountIds.length > 0) {
      await connection.db
        .delete(emailVerificationTokens)
        .where(inArray(emailVerificationTokens.accountId, accountIds));
    }

    await connection.db
      .delete(students)
      .where(like(students.email, `${EMAIL_PREFIX}%`));
    await connection.db
      .delete(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
  }

  async function createStudent(
    email: string,
    overrides: { emailVerified?: boolean; deleted?: boolean } = {},
  ): Promise<string> {
    const passwordHash = await passwords.hash(PASSWORD);
    const [row] = await connection.db
      .insert(students)
      .values({
        email,
        passwordHash,
        fullName: "Nabila Rahma",
        emailVerifiedAt: overrides.emailVerified ? new Date() : null,
        deletedAt: overrides.deleted ? new Date() : null,
      })
      .returning({ id: students.id });

    return row!.id;
  }

  async function createOrganizer(email: string): Promise<string> {
    const passwordHash = await passwords.hash(PASSWORD);
    const [row] = await connection.db
      .insert(organizations)
      .values({
        email,
        passwordHash,
        name: "HIMTI UIN Walisongo",
      })
      .returning({ id: organizations.id });

    return row!.id;
  }

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    await cleanup();

    passwords = new PasswordService();
    redis = new FakeRedis();
    throttle = new LoginThrottleService(redis);
    service = new AuthService(
      passwords,
      new TokenService(connection),
      new AuthRepository(connection),
      throttle,
      new SessionService(new JwtService(), createTestConfig()),
    );
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("mahasiswa dapat login, menerima Account, dan JWT-nya sah", async () => {
    const email = uniqueEmail();
    const id = await createStudent(email, { emailVerified: true });
    redis.clear();

    const result = await service.login(
      { email, password: PASSWORD },
      "10.0.0.1",
    );

    expect(result.account).toEqual({
      id,
      accountType: "STUDENT",
      role: "STUDENT",
      email,
      displayName: "Nabila Rahma",
      emailVerified: true,
      verificationState: null,
      homePath: "/student/registrations",
    });

    const sessions = new SessionService(new JwtService(), createTestConfig());
    const claims = await sessions.verify(result.session.token, "public");
    expect(claims).toMatchObject({
      sub: id,
      account_type: "STUDENT",
      role: "STUDENT",
      aud: "web",
    });
  }, 30_000);

  it("penyelenggara belum APPROVED tetap dapat login dan diarahkan ke verifikasi", async () => {
    const email = uniqueEmail();
    const id = await createOrganizer(email);
    redis.clear();

    const result = await service.login(
      { email, password: PASSWORD },
      "10.0.0.2",
    );

    expect(result.account).toMatchObject({
      id,
      accountType: "ORGANIZER",
      email,
      verificationState: "NOT_SUBMITTED",
      homePath: "/organizer/verification",
    });
  }, 30_000);

  it("kata sandi salah dan email tidak dikenal sama-sama 401 generik", async () => {
    const email = uniqueEmail();
    await createStudent(email);
    redis.clear();

    await expect(
      service.login({ email, password: "Salah#2026" }, "10.0.0.3"),
    ).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      httpStatus: HttpStatus.UNAUTHORIZED,
      message: "Email atau kata sandi salah.",
    });

    await expect(
      service.login({ email: uniqueEmail(), password: PASSWORD }, "10.0.0.4"),
    ).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      httpStatus: HttpStatus.UNAUTHORIZED,
    });
  }, 30_000);

  it("akun dengan deleted_at tidak dapat login walau kata sandi benar", async () => {
    const email = uniqueEmail();
    await createStudent(email, { deleted: true });
    redis.clear();

    await expect(
      service.login({ email, password: PASSWORD }, "10.0.0.5"),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  }, 30_000);

  it(`setelah ${LOGIN_EMAIL_FAILURE_LIMIT} kegagalan, login benar tetap 429`, async () => {
    const email = uniqueEmail();
    await createStudent(email);
    redis.clear();

    for (let attempt = 0; attempt < LOGIN_EMAIL_FAILURE_LIMIT; attempt++) {
      await expect(
        service.login({ email, password: "Salah#2026" }, "10.0.0.6"),
      ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    }

    await expect(
      service.login({ email, password: PASSWORD }, "10.0.0.6"),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      httpStatus: HttpStatus.TOO_MANY_REQUESTS,
      retryAfter: 600,
    });
  }, 60_000);

  it("Redis mati: login gagal tertutup dengan 503", async () => {
    const email = uniqueEmail();
    await createStudent(email);
    redis.clear();
    redis.failing = true;

    await expect(
      service.login({ email, password: PASSWORD }, "10.0.0.7"),
    ).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
    });

    redis.failing = false;
  }, 30_000);
});
