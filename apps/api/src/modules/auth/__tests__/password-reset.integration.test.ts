import { randomUUID } from "node:crypto";
import { JwtService } from "@nestjs/jwt";
import {
  admins,
  createDb,
  organizations,
  passwordResetTokens,
  students,
} from "@ruang-tumbuh/db";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import { SessionService } from "../../../common/auth/session.service.js";
import { createTestConfig } from "../../../common/guards/__tests__/guard-test-utils.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import { AuthRepository } from "../auth.repository.js";
import {
  FORGOT_PASSWORD_MESSAGE,
  PasswordResetService,
} from "../password-reset.service.js";
import { PasswordService } from "../password.service.js";
import type { TaskScheduler } from "../task-scheduler.js";
import {
  hashPasswordResetToken,
  PASSWORD_RESET_TTL_MS,
  TokenService,
} from "../token.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w2-08-";
const PASSWORD = "Tumbuh#2026";
const NEW_PASSWORD = "Baru#2026";
const IP = "127.0.0.1";

interface EnqueuedReset {
  accountType: "STUDENT" | "ORGANIZER";
  accountId: string;
  token: string;
}

interface EnqueuedChange {
  accountType: "STUDENT" | "ORGANIZER";
  accountId: string;
}

class StubEmailProducer {
  readonly resets: EnqueuedReset[] = [];
  readonly changes: EnqueuedChange[] = [];

  async enqueueVerification(): Promise<boolean> {
    return true;
  }

  async enqueuePasswordReset(
    accountType: "STUDENT" | "ORGANIZER",
    accountId: string,
    token: string,
  ): Promise<boolean> {
    this.resets.push({ accountType, accountId, token });
    return true;
  }

  async enqueuePasswordChanged(
    accountType: "STUDENT" | "ORGANIZER",
    accountId: string,
  ): Promise<boolean> {
    this.changes.push({ accountType, accountId });
    return true;
  }
}

class FakeScheduler implements TaskScheduler {
  readonly tasks: Array<() => Promise<void>> = [];

  schedule(task: () => Promise<void>): void {
    this.tasks.push(task);
  }

  async flush(): Promise<void> {
    const tasks = this.tasks.splice(0, this.tasks.length);
    await Promise.all(tasks.map((task) => task()));
  }
}

const integration = TEST_DATABASE_URL ? describe : describe.skip;

integration("reset dan ubah kata sandi A-08/A-09/A-10 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: AuthRepository;
  let tokenService: TokenService;
  let passwords: PasswordService;
  let sessions: SessionService;
  let scheduler: FakeScheduler;
  let service: PasswordResetService;
  const producer = new StubEmailProducer();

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
        .delete(passwordResetTokens)
        .where(inArray(passwordResetTokens.accountId, accountIds));
    }

    await connection.db
      .delete(students)
      .where(like(students.email, `${EMAIL_PREFIX}%`));
    await connection.db
      .delete(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    await connection.db
      .delete(admins)
      .where(like(admins.email, `${EMAIL_PREFIX}%`));
  }

  async function seedStudent(
    options: { passwordHash?: string } = {},
  ): Promise<{ id: string; email: string; passwordHash: string }> {
    const email = `${EMAIL_PREFIX}${randomUUID()}@example.com`;
    const passwordHash =
      options.passwordHash ?? (await passwords.hash(PASSWORD));
    const [student] = await connection.db
      .insert(students)
      .values({
        email,
        passwordHash,
        fullName: "Nabila Uji",
        nim: "2206019999",
      })
      .returning({ id: students.id });

    return { id: student!.id, email, passwordHash };
  }

  async function seedResetToken(
    accountId: string,
    options: { raw?: string; expiresAt?: Date } = {},
  ): Promise<string> {
    const raw = options.raw ?? `${randomUUID()}${randomUUID()}`;
    await connection.db.insert(passwordResetTokens).values({
      accountType: "STUDENT",
      accountId,
      tokenHash: hashPasswordResetToken(raw),
      expiresAt:
        options.expiresAt ?? new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    });
    return raw;
  }

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    repository = new AuthRepository(connection);
    tokenService = new TokenService(connection, producer as never);
    passwords = new PasswordService();
    sessions = new SessionService(new JwtService(), createTestConfig());
    scheduler = new FakeScheduler();
    service = new PasswordResetService(
      repository,
      tokenService,
      passwords,
      {
        assertWithin: async () => undefined,
      } as unknown as RateLimitService,
      sessions,
      scheduler,
    );
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("A-08 menerbitkan token 1 jam untuk akun terdaftar dan mengantrekan email", async () => {
    const student = await seedStudent();
    const before = producer.resets.length;

    expect(await service.forgotPassword(student.email, IP)).toEqual({
      message: FORGOT_PASSWORD_MESSAGE,
    });
    expect(scheduler.tasks).toHaveLength(1);
    await scheduler.flush();

    const enqueued = producer.resets.slice(before);
    expect(enqueued).toHaveLength(1);
    expect(enqueued[0]!.accountId).toBe(student.id);

    const rows = await connection.db
      .select({
        tokenHash: passwordResetTokens.tokenHash,
        expiresAt: passwordResetTokens.expiresAt,
        usedAt: passwordResetTokens.usedAt,
      })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.accountId, student.id));

    expect(rows).toHaveLength(1);
    expect(rows[0]!.tokenHash).toBe(
      hashPasswordResetToken(enqueued[0]!.token),
    );
    expect(rows[0]!.usedAt).toBeNull();
    expect(
      Math.round(
        (rows[0]!.expiresAt.getTime() - Date.now()) / (60 * 60 * 1000),
      ),
    ).toBe(1);
  });

  it("A-08 memberi respons seragam dan tidak mengantrekan untuk email tidak terdaftar atau admin", async () => {
    const adminEmail = `${EMAIL_PREFIX}${randomUUID()}@ruangtumbuh.id`;
    await connection.db.insert(admins).values({
      email: adminEmail,
      passwordHash: "hash-uji",
      fullName: "Admin Uji",
    });
    const before = producer.resets.length;

    const unknown = await service.forgotPassword(
      `${EMAIL_PREFIX}tidak-ada@example.com`,
      IP,
    );
    await service.forgotPassword(adminEmail, IP);
    await scheduler.flush();

    expect(unknown.message).toBe(FORGOT_PASSWORD_MESSAGE);
    expect(producer.resets).toHaveLength(before);
  });

  it("A-08 membatalkan token aktif sebelumnya saat menerbitkan token baru", async () => {
    const student = await seedStudent();
    const first = await seedResetToken(student.id);

    await service.forgotPassword(student.email, IP);
    await scheduler.flush();

    const rows = await connection.db
      .select({
        tokenHash: passwordResetTokens.tokenHash,
        usedAt: passwordResetTokens.usedAt,
      })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.accountId, student.id));

    expect(rows).toHaveLength(2);
    const old = rows.find(
      (row) => row.tokenHash === hashPasswordResetToken(first),
    );
    expect(old?.usedAt).not.toBeNull();
    expect(rows.filter((row) => row.usedAt === null)).toHaveLength(1);
  });

  it("A-09 mengganti kata sandi, mengisi password_changed_at, dan memakai token", async () => {
    const student = await seedStudent();
    const raw = await seedResetToken(student.id);

    await expect(
      service.resetPassword(raw, NEW_PASSWORD, IP),
    ).resolves.toEqual({ reset: true });

    const [row] = await connection.db
      .select({
        passwordHash: students.passwordHash,
        passwordChangedAt: students.passwordChangedAt,
      })
      .from(students)
      .where(eq(students.id, student.id));

    expect(await passwords.verify(row!.passwordHash, NEW_PASSWORD)).toBe(true);
    expect(row!.passwordChangedAt).not.toBeNull();

    const [token] = await connection.db
      .select({ usedAt: passwordResetTokens.usedAt })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.accountId, student.id));
    expect(token!.usedAt).not.toBeNull();
    expect(producer.changes.at(-1)?.accountId).toBe(student.id);
  });

  it("A-09 dua reset paralel dengan token sama: tepat satu sukses", async () => {
    const student = await seedStudent();
    const raw = await seedResetToken(student.id);

    const results = await Promise.allSettled([
      service.resetPassword(raw, NEW_PASSWORD, IP),
      service.resetPassword(raw, "Lain#2026", IP),
    ]);

    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
  });

  it("A-09 menolak token kedaluwarsa dan token tak dikenal", async () => {
    const student = await seedStudent();
    const expired = await seedResetToken(student.id, {
      expiresAt: new Date(Date.now() - 1_000),
    });

    await expect(
      service.resetPassword(expired, NEW_PASSWORD, IP),
    ).rejects.toMatchObject({ code: "TOKEN_INVALID_OR_EXPIRED" });

    await expect(
      service.resetPassword(`${randomUUID()}${randomUUID()}`, NEW_PASSWORD, IP),
    ).rejects.toMatchObject({ code: "TOKEN_INVALID_OR_EXPIRED" });

    const [row] = await connection.db
      .select({ passwordChangedAt: students.passwordChangedAt })
      .from(students)
      .where(eq(students.id, student.id));
    expect(row!.passwordChangedAt).toBeNull();
  });

  it("A-09 menolak kata sandi baru yang sama dengan lama dan token tetap aktif", async () => {
    const student = await seedStudent();
    const raw = await seedResetToken(student.id);

    await expect(
      service.resetPassword(raw, PASSWORD, IP),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      details: [{ field: "newPassword", code: "PASSWORD_POLICY" }],
    });

    const [token] = await connection.db
      .select({ usedAt: passwordResetTokens.usedAt })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.accountId, student.id));
    expect(token!.usedAt).toBeNull();
  });

  it("A-10 mengganti kata sandi, menerbitkan sesi baru yang sah, dan mencabut sesi lama", async () => {
    const student = await seedStudent();
    const oldSession = await sessions.issue(
      {
        id: student.id,
        accountType: "STUDENT",
        role: "STUDENT",
        passwordChangedAt: null,
      },
      "public",
    );
    const oldClaims = await sessions.verify(oldSession.token, "public");

    const account: AuthenticatedAccount = {
      id: student.id,
      accountType: "STUDENT",
      role: "STUDENT",
      email: student.email,
      displayName: "Nabila Uji",
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };

    const result = await service.changePassword(
      account,
      PASSWORD,
      NEW_PASSWORD,
    );

    expect(result.changed).toBe(true);

    const [row] = await connection.db
      .select({
        passwordHash: students.passwordHash,
        passwordChangedAt: students.passwordChangedAt,
      })
      .from(students)
      .where(eq(students.id, student.id));

    expect(await passwords.verify(row!.passwordHash, NEW_PASSWORD)).toBe(true);
    expect(row!.passwordChangedAt).not.toBeNull();
    expect(producer.changes.at(-1)?.accountId).toBe(student.id);

    const newClaims = await sessions.verify(result.session.token, "public");
    expect(newClaims).not.toBeNull();
    expect(newClaims!.iat * 1000).toBeGreaterThanOrEqual(
      row!.passwordChangedAt!.getTime(),
    );

    // Sesi lama dicabut: `iat` lebih lama dari `password_changed_at`.
    expect(oldClaims!.iat * 1000).toBeLessThan(
      row!.passwordChangedAt!.getTime(),
    );
  });

  it("A-10 menolak kata sandi saat ini yang salah tanpa mengubah hash", async () => {
    const student = await seedStudent();
    const account: AuthenticatedAccount = {
      id: student.id,
      accountType: "STUDENT",
      role: "STUDENT",
      email: student.email,
      displayName: "Nabila Uji",
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };

    await expect(
      service.changePassword(account, "Salah#2026", NEW_PASSWORD),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      details: [{ field: "currentPassword", code: "CURRENT_PASSWORD_INCORRECT" }],
    });

    const [row] = await connection.db
      .select({ passwordHash: students.passwordHash })
      .from(students)
      .where(eq(students.id, student.id));
    expect(await passwords.verify(row!.passwordHash, PASSWORD)).toBe(true);
  });
});
