import { randomUUID } from "node:crypto";
import { JwtService } from "@nestjs/jwt";
import {
  createDb,
  emailVerificationTokens,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SessionService } from "../../../common/auth/session.service.js";
import { createTestConfig } from "../../../common/guards/__tests__/guard-test-utils.js";
import { AuthRepository } from "../auth.repository.js";
import { AuthService } from "../auth.service.js";
import type { LoginThrottleService } from "../login-throttle.service.js";
import { PasswordService } from "../password.service.js";
import {
  TokenService,
  hashEmailVerificationToken,
} from "../token.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w2-05-";

/**
 * Uji balapan nyata membutuhkan PostgreSQL yang sudah dimigrasikan. Jalankan
 * dengan `TEST_DATABASE_URL=postgres://... pnpm --filter @ruang-tumbuh/api test`.
 * Uji ini dilewati bila variabel tersebut tidak diisi agar `pnpm test` tetap
 * cepat dan tidak menyentuh database pengembangan.
 */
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

integration("sign up A-01/A-02 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let service: AuthService;
  const emailProducer = new StubEmailProducer();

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

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    const repository = new AuthRepository(connection);
    service = new AuthService(
      new PasswordService(),
      new TokenService(connection, emailProducer as never),
      repository,
      {} as unknown as LoginThrottleService,
      new SessionService(new JwtService(), createTestConfig()),
    );
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("20 sign up paralel dengan email sama: tepat satu sukses", async () => {
    const email = `${EMAIL_PREFIX}${randomUUID()}@gmail.com`;
    const input = {
      fullName: "Nabila Rahma",
      email,
      nim: "2206012345",
      password: "Tumbuh#2026",
    };

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => service.signupStudent(input)),
    );

    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);

    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(rejected).toHaveLength(19);
    for (const result of rejected) {
      expect(result.reason).toMatchObject({ code: "EMAIL_TAKEN" });
    }

    const rows = await connection.db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.email, email));
    expect(rows).toHaveLength(1);

    const tokens = await connection.db
      .select({
        usedAt: emailVerificationTokens.usedAt,
        tokenHash: emailVerificationTokens.tokenHash,
      })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.accountId, rows[0]!.id));

    expect(tokens).toHaveLength(1);
    expect(tokens[0]!.usedAt).toBeNull();

    // Bukti "email setelah commit": job diantrekan dengan token yang hash-nya
    // sudah tersimpan, dan hanya sekali walau ada 20 percobaan sign up.
    const enqueued = emailProducer.verifications.filter(
      (item) => item.accountId === rows[0]!.id,
    );
    expect(enqueued).toHaveLength(1);
    expect(enqueued[0]!.accountType).toBe("STUDENT");
    expect(hashEmailVerificationToken(enqueued[0]!.token)).toBe(
      tokens[0]!.tokenHash,
    );
  }, 60_000);

  it("sign up mahasiswa dan penyelenggara paralel dengan email sama: tepat satu sukses", async () => {
    const email = `${EMAIL_PREFIX}${randomUUID()}@example.org`;

    const results = await Promise.allSettled([
      service.signupStudent({
        fullName: "Nabila Rahma",
        email,
        password: "Tumbuh#2026",
      }),
      service.signupOrganizer({
        name: "HIMTI UIN Walisongo",
        email,
        password: "Tumbuh#2026",
      }),
    ]);

    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.find((result) => result.status === "rejected"),
    ).toMatchObject({
      status: "rejected",
      reason: { code: "EMAIL_TAKEN" },
    });

    const studentRows = await connection.db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.email, email));
    const organizerRows = await connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.email, email));

    expect(studentRows.length + organizerRows.length).toBe(1);
  }, 60_000);
});
