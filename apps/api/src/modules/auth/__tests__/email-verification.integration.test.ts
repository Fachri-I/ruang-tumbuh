import { randomUUID } from "node:crypto";
import {
  createDb,
  emailVerificationTokens,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import { AuthRepository } from "../auth.repository.js";
import {
  EmailVerificationService,
  RESEND_VERIFICATION_MESSAGE,
} from "../email-verification.service.js";
import type { ResendThrottleService } from "../resend-throttle.service.js";
import type { TaskScheduler } from "../task-scheduler.js";
import {
  generateEmailVerificationToken,
  hashEmailVerificationToken,
  TokenService,
} from "../token.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w2-06-";
const IP = "127.0.0.1";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

interface EnqueuedVerification {
  accountType: "STUDENT" | "ORGANIZER";
  accountId: string;
  token: string;
}

class StubEmailProducer {
  readonly verifications: EnqueuedVerification[] = [];

  async enqueueVerification(
    accountType: "STUDENT" | "ORGANIZER",
    accountId: string,
    token: string,
  ): Promise<boolean> {
    this.verifications.push({ accountType, accountId, token });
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

integration("verifikasi email A-03/A-04 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: AuthRepository;
  let tokenService: TokenService;
  let service: EmailVerificationService;
  let scheduler: FakeScheduler;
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

  async function seedStudent(options: {
    emailVerifiedAt?: Date | null;
    deletedAt?: Date | null;
    token?: { raw: string; expiresAt: Date };
  } = {}): Promise<{ id: string; email: string }> {
    const email = `${EMAIL_PREFIX}${randomUUID()}@example.com`;
    const [student] = await connection.db
      .insert(students)
      .values({
        email,
        passwordHash: "hash-uji",
        fullName: "Nabila Uji",
        nim: "2206019999",
        emailVerifiedAt: options.emailVerifiedAt ?? null,
        deletedAt: options.deletedAt ?? null,
      })
      .returning({ id: students.id });

    if (options.token) {
      await connection.db.insert(emailVerificationTokens).values({
        accountType: "STUDENT",
        accountId: student!.id,
        tokenHash: hashEmailVerificationToken(options.token.raw),
        expiresAt: options.token.expiresAt,
      });
    }

    return { id: student!.id, email };
  }

  async function seedToken(
    accountId: string,
    options: { raw?: string; expiresAt?: Date } = {},
  ): Promise<string> {
    const raw = options.raw ?? generateEmailVerificationToken();
    await connection.db.insert(emailVerificationTokens).values({
      accountType: "STUDENT",
      accountId,
      tokenHash: hashEmailVerificationToken(raw),
      expiresAt:
        options.expiresAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    return raw;
  }

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    repository = new AuthRepository(connection);
    tokenService = new TokenService(connection, producer as never);
    scheduler = new FakeScheduler();
    service = new EmailVerificationService(
      repository,
      tokenService,
      {
        assertAllowed: async () => undefined,
      } as unknown as ResendThrottleService,
      {
        assertWithin: async () => undefined,
      } as unknown as RateLimitService,
      scheduler,
    );
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("A-03 memverifikasi token sah, menandai terpakai, dan mengisi email_verified_at", async () => {
    const student = await seedStudent();
    const token = await seedToken(student.id);

    const result = await service.verifyEmail(token, IP);

    expect(result).toEqual({ accountType: "STUDENT", verified: true });

    const [row] = await connection.db
      .select({
        emailVerifiedAt: students.emailVerifiedAt,
        usedAt: emailVerificationTokens.usedAt,
      })
      .from(students)
      .innerJoin(
        emailVerificationTokens,
        eq(emailVerificationTokens.accountId, students.id),
      )
      .where(eq(students.id, student.id));

    expect(row!.emailVerifiedAt).not.toBeNull();
    expect(row!.usedAt).not.toBeNull();
  });

  it("A-03 menolak pemakaian kedua token yang sama", async () => {
    const student = await seedStudent();
    const token = await seedToken(student.id);

    await service.verifyEmail(token, IP);
    await expect(service.verifyEmail(token, IP)).rejects.toMatchObject({
      code: "TOKEN_INVALID_OR_EXPIRED",
      httpStatus: 400,
    });
  });

  it("A-03 menolak token kedaluwarsa tanpa mengubah akun", async () => {
    const student = await seedStudent();
    const token = await seedToken(student.id, {
      expiresAt: new Date(Date.now() - 1_000),
    });

    await expect(service.verifyEmail(token, IP)).rejects.toMatchObject({
      code: "TOKEN_INVALID_OR_EXPIRED",
    });

    const [row] = await connection.db
      .select({
        emailVerifiedAt: students.emailVerifiedAt,
        usedAt: emailVerificationTokens.usedAt,
      })
      .from(students)
      .innerJoin(
        emailVerificationTokens,
        eq(emailVerificationTokens.accountId, students.id),
      )
      .where(eq(students.id, student.id));

    expect(row!.emailVerifiedAt).toBeNull();
    expect(row!.usedAt).toBeNull();
  });

  it("A-03 tidak membedakan token tak dikenal, terpakai, dan kedaluwarsa", async () => {
    await expect(
      service.verifyEmail(generateEmailVerificationToken(), IP),
    ).rejects.toMatchObject({ code: "TOKEN_INVALID_OR_EXPIRED" });
  });

  it("A-03 menolak token milik akun yang sudah dihapus", async () => {
    const student = await seedStudent({ deletedAt: new Date() });
    const token = await seedToken(student.id);

    await expect(service.verifyEmail(token, IP)).rejects.toMatchObject({
      code: "TOKEN_INVALID_OR_EXPIRED",
    });

    const [row] = await connection.db
      .select({ usedAt: emailVerificationTokens.usedAt })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.accountId, student.id));

    expect(row!.usedAt).toBeNull();
  });

  it("A-03 tetap 200 untuk akun terverifikasi dan mempertahankan stempel lama", async () => {
    const verifiedAt = new Date("2026-01-02T03:04:05.000Z");
    const student = await seedStudent({ emailVerifiedAt: verifiedAt });
    const token = await seedToken(student.id);

    await expect(service.verifyEmail(token, IP)).resolves.toEqual({
      accountType: "STUDENT",
      verified: true,
    });

    const [row] = await connection.db
      .select({ emailVerifiedAt: students.emailVerifiedAt })
      .from(students)
      .where(eq(students.id, student.id));

    expect(row!.emailVerifiedAt?.toISOString()).toBe(verifiedAt.toISOString());
  });

  it("A-03 dua verifikasi paralel dengan token sama: tepat satu sukses", async () => {
    const student = await seedStudent();
    const token = await seedToken(student.id);

    const results = await Promise.allSettled([
      service.verifyEmail(token, IP),
      service.verifyEmail(token, IP),
    ]);

    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
  });

  it("A-03 memverifikasi akun penyelenggara", async () => {
    const email = `${EMAIL_PREFIX}${randomUUID()}@kampus.ac.id`;
    const [organization] = await connection.db
      .insert(organizations)
      .values({ email, passwordHash: "hash-uji", name: "BEM Uji" })
      .returning({ id: organizations.id });

    const raw = generateEmailVerificationToken();
    await connection.db.insert(emailVerificationTokens).values({
      accountType: "ORGANIZER",
      accountId: organization!.id,
      tokenHash: hashEmailVerificationToken(raw),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await expect(service.verifyEmail(raw, IP)).resolves.toEqual({
      accountType: "ORGANIZER",
      verified: true,
    });
  });

  it("A-04 hanya mengirim ulang untuk akun yang belum terverifikasi", async () => {
    const unverified = await seedStudent();
    const verified = await seedStudent({ emailVerifiedAt: new Date() });
    const before = producer.verifications.length;

    expect(await service.resendVerification(unverified.email)).toEqual({
      message: RESEND_VERIFICATION_MESSAGE,
    });
    expect(scheduler.tasks).toHaveLength(1);
    await scheduler.flush();

    const enqueued = producer.verifications.slice(before);
    expect(enqueued).toHaveLength(1);
    expect(enqueued[0]!.accountId).toBe(unverified.id);

    const tokens = await connection.db
      .select({ usedAt: emailVerificationTokens.usedAt })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.accountId, unverified.id));
    expect(tokens).toHaveLength(1);
    expect(tokens[0]!.usedAt).toBeNull();

    const verifiedTokens = await connection.db
      .select({ id: emailVerificationTokens.id })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.accountId, verified.id));
    expect(verifiedTokens).toHaveLength(0);
  });

  it("A-04 memberi pesan seragam untuk email tidak terdaftar tanpa mengantrekan email", async () => {
    const before = producer.verifications.length;

    const result = await service.resendVerification(
      `${EMAIL_PREFIX}tidak-ada@example.com`,
    );
    await scheduler.flush();

    expect(result.message).toBe(RESEND_VERIFICATION_MESSAGE);
    expect(producer.verifications).toHaveLength(before);
  });
});
