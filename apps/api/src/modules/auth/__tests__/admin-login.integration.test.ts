import { randomUUID } from "node:crypto";
import { HttpStatus } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { admins, createDb, students } from "@ruang-tumbuh/db";
import { like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AccountLoader } from "../../../common/auth/account-loader.service.js";
import { SessionService } from "../../../common/auth/session.service.js";
import {
  createContext,
  createTestConfig,
} from "../../../common/guards/__tests__/guard-test-utils.js";
import { JwtAuthGuard } from "../../../common/guards/jwt-auth.guard.js";
import type { RedisClient } from "../../../common/redis/redis.types.js";
import { AdminAuthService } from "../admin-auth.service.js";
import {
  ADMIN_LOGIN_EMAIL_FAILURE_LIMIT,
  AdminLoginThrottleService,
} from "../admin-login-throttle.service.js";
import { AuthRepository } from "../auth.repository.js";
import { PasswordService } from "../password.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w2-10-";
const PASSWORD = "Admin#2026";
const NEW_PASSWORD = "Rotasi#2026";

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

const integration = TEST_DATABASE_URL ? describe : describe.skip;

integration("login admin A-35 dan rotasi (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let service: AdminAuthService;
  let sessions: SessionService;
  let guard: JwtAuthGuard;
  let passwords: PasswordService;
  let redis: FakeRedis;

  function uniqueEmail(): string {
    return `${EMAIL_PREFIX}${randomUUID()}@ruangtumbuh.id`;
  }

  async function cleanup(): Promise<void> {
    await connection.db
      .delete(admins)
      .where(like(admins.email, `${EMAIL_PREFIX}%`));
    await connection.db
      .delete(students)
      .where(like(students.email, `${EMAIL_PREFIX}%`));
  }

  async function createAdmin(
    email: string,
    password = PASSWORD,
  ): Promise<string> {
    const passwordHash = await passwords.hash(password);
    const [row] = await connection.db
      .insert(admins)
      .values({
        email,
        passwordHash,
        fullName: "Super Administrator",
      })
      .returning({ id: admins.id });

    return row!.id;
  }

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    await cleanup();

    const config = createTestConfig();
    passwords = new PasswordService();
    redis = new FakeRedis();
    sessions = new SessionService(new JwtService(), config);
    guard = new JwtAuthGuard(
      new Reflector(),
      sessions,
      new AccountLoader(connection),
      config,
    );

    service = new AdminAuthService(
      passwords,
      new AuthRepository(connection),
      new AdminLoginThrottleService(redis),
      sessions,
    );
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("A-35 hanya membaca tabel admins dan menerbitkan cookie sesi admin 8 jam", async () => {
    const email = uniqueEmail();
    const id = await createAdmin(email);

    const result = await service.login(
      { email, password: PASSWORD },
      "10.0.0.1",
    );

    expect(result.account).toMatchObject({
      id,
      accountType: "ADMIN",
      role: "SUPER_ADMIN",
      email,
      homePath: "/",
      verificationState: null,
    });
    expect(result.session.cookieName).toBe("rt_admin");
    expect(result.session.maxAgeSeconds).toBe(8 * 60 * 60);

    const claims = await sessions.verify(result.session.token, "admin");
    expect(claims).toMatchObject({
      sub: id,
      account_type: "ADMIN",
      role: "SUPER_ADMIN",
      aud: "admin",
      iss: "ruang-tumbuh",
    });

    // Token admin tidak sah di host publik (dua rahasia dan dua aud).
    await expect(
      sessions.verify(result.session.token, "public"),
    ).resolves.toBeNull();
  });

  it("A-35 tidak menerima akun mahasiswa walau kata sandinya sama (S-06)", async () => {
    const email = uniqueEmail();
    const passwordHash = await passwords.hash(PASSWORD);
    await connection.db.insert(students).values({
      email,
      passwordHash,
      fullName: "Mahasiswa Uji",
    });

    await expect(
      service.login({ email, password: PASSWORD }, "10.0.0.2"),
    ).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      httpStatus: HttpStatus.UNAUTHORIZED,
    });
  });

  it(`A-35 mengunci email admin setelah ${ADMIN_LOGIN_EMAIL_FAILURE_LIMIT} kata sandi salah`, async () => {
    const email = uniqueEmail();
    await createAdmin(email);
    redis.clear();

    for (
      let attempt = 0;
      attempt < ADMIN_LOGIN_EMAIL_FAILURE_LIMIT;
      attempt++
    ) {
      await expect(
        service.login({ email, password: "Salah#2026" }, "10.0.0.3"),
      ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    }

    await expect(
      service.login({ email, password: PASSWORD }, "10.0.0.4"),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      httpStatus: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it("rotasi kata sandi mengisi password_changed_at dan mencabut sesi lama (S-07)", async () => {
    const email = uniqueEmail();
    const id = await createAdmin(email);
    redis.clear();

    const first = await service.login(
      { email, password: PASSWORD },
      "10.0.0.5",
    );
    const claims = await sessions.verify(first.session.token, "admin");
    expect(claims).not.toBeNull();

    const before = await guard.canActivate(
      createContext({
        hostname: "admin.localhost",
        cookies: { rt_admin: first.session.token },
      }),
    );
    expect(before).toBe(true);

    // Perilaku yang sama dengan skrip `rotate-admin-password`.
    const passwordHash = await passwords.hash(NEW_PASSWORD);
    const changedAt = new Date();
    await connection.db
      .update(admins)
      .set({ passwordHash, passwordChangedAt: changedAt })
      .where(like(admins.email, email));

    expect(claims!.iat * 1000).toBeLessThan(changedAt.getTime());

    await expect(
      guard.canActivate(
        createContext({
          hostname: "admin.localhost",
          cookies: { rt_admin: first.session.token },
        }),
      ),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });

    await expect(
      service.login({ email, password: PASSWORD }, "10.0.0.6"),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });

    const rotated = await service.login(
      { email, password: NEW_PASSWORD },
      "10.0.0.7",
    );
    expect(rotated.account.id).toBe(id);

    const newClaims = await sessions.verify(rotated.session.token, "admin");
    expect(newClaims!.iat * 1000).toBeGreaterThanOrEqual(
      changedAt.getTime() - 1000,
    );
  });
});
