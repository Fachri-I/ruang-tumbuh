import { randomUUID } from "node:crypto";
import {
  createDb,
  emailVerificationTokens,
  passwordResetTokens,
} from "@ruang-tumbuh/db";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PurgeTokensJob } from "../purge-tokens.job.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const integration = TEST_DATABASE_URL ? describe : describe.skip;

const DAY_MS = 24 * 60 * 60 * 1000;

function tokenHash(): string {
  return `${randomUUID()}${randomUUID()}`.replace(/-/g, "");
}

integration("purge-tokens (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let job: PurgeTokensJob;
  const emailTokenIds: string[] = [];
  const resetTokenIds: string[] = [];

  beforeAll(() => {
    connection = createDb(TEST_DATABASE_URL as string, 5);
    job = new PurgeTokensJob({ db: connection.db, pool: connection.pool });
  });

  afterAll(async () => {
    if (emailTokenIds.length > 0) {
      await connection.db
        .delete(emailVerificationTokens)
        .where(inArray(emailVerificationTokens.id, emailTokenIds));
    }
    if (resetTokenIds.length > 0) {
      await connection.db
        .delete(passwordResetTokens)
        .where(inArray(passwordResetTokens.id, resetTokenIds));
    }
    await connection.pool.end();
  });

  async function insertEmailToken(input: {
    expiresAt: Date;
    usedAt?: Date | null;
  }): Promise<string> {
    const [row] = await connection.db
      .insert(emailVerificationTokens)
      .values({
        accountType: "STUDENT",
        accountId: randomUUID(),
        tokenHash: tokenHash(),
        expiresAt: input.expiresAt,
        usedAt: input.usedAt ?? null,
      })
      .returning({ id: emailVerificationTokens.id });

    emailTokenIds.push(row!.id);
    return row!.id;
  }

  async function insertResetToken(input: {
    expiresAt: Date;
    usedAt?: Date | null;
  }): Promise<string> {
    const [row] = await connection.db
      .insert(passwordResetTokens)
      .values({
        accountType: "ORGANIZER",
        accountId: randomUUID(),
        tokenHash: tokenHash(),
        expiresAt: input.expiresAt,
        usedAt: input.usedAt ?? null,
      })
      .returning({ id: passwordResetTokens.id });

    resetTokenIds.push(row!.id);
    return row!.id;
  }

  async function existingEmailTokenIds(ids: string[]): Promise<string[]> {
    const rows = await connection.db
      .select({ id: emailVerificationTokens.id })
      .from(emailVerificationTokens)
      .where(inArray(emailVerificationTokens.id, ids));
    return rows.map((row) => row.id);
  }

  async function existingResetTokenIds(ids: string[]): Promise<string[]> {
    const rows = await connection.db
      .select({ id: passwordResetTokens.id })
      .from(passwordResetTokens)
      .where(inArray(passwordResetTokens.id, ids));
    return rows.map((row) => row.id);
  }

  it("menghapus token > 7 hari setelah kedaluwarsa/terpakai dan menyisakan yang lain", async () => {
    const now = new Date();

    const expiredOld = await insertEmailToken({
      expiresAt: new Date(now.getTime() - 8 * DAY_MS),
    });
    const expiredFresh = await insertEmailToken({
      expiresAt: new Date(now.getTime() - 6 * DAY_MS),
    });
    const usedOld = await insertEmailToken({
      expiresAt: new Date(now.getTime() + DAY_MS),
      usedAt: new Date(now.getTime() - 8 * DAY_MS),
    });
    const usedFresh = await insertEmailToken({
      expiresAt: new Date(now.getTime() + DAY_MS),
      usedAt: new Date(now.getTime() - 6 * DAY_MS),
    });
    const active = await insertEmailToken({
      expiresAt: new Date(now.getTime() + DAY_MS),
    });

    const resetExpiredOld = await insertResetToken({
      expiresAt: new Date(now.getTime() - 8 * DAY_MS),
    });
    const resetUsedOld = await insertResetToken({
      expiresAt: new Date(now.getTime() + DAY_MS),
      usedAt: new Date(now.getTime() - 8 * DAY_MS),
    });
    const resetActive = await insertResetToken({
      expiresAt: new Date(now.getTime() + DAY_MS),
    });

    const result = await job.run(now);

    expect(result.emailVerificationTokens).toBeGreaterThanOrEqual(2);
    expect(result.passwordResetTokens).toBeGreaterThanOrEqual(2);

    const remainingEmail = await existingEmailTokenIds([
      expiredOld,
      expiredFresh,
      usedOld,
      usedFresh,
      active,
    ]);
    expect(remainingEmail.sort()).toEqual(
      [expiredFresh, usedFresh, active].sort(),
    );

    const remainingReset = await existingResetTokenIds([
      resetExpiredOld,
      resetUsedOld,
      resetActive,
    ]);
    expect(remainingReset.sort()).toEqual([resetActive].sort());
  });

  it("idempoten: menjalankan ulang tidak menghapus baris yang tersisa", async () => {
    const now = new Date();
    const fresh = await insertEmailToken({
      expiresAt: new Date(now.getTime() - 6 * DAY_MS),
    });

    await job.run(now);
    await job.run(now);

    expect(await existingEmailTokenIds([fresh])).toEqual([fresh]);
  });
});
