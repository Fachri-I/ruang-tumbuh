import { randomUUID } from "node:crypto";
import {
  createDb,
  organizationVerifications,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminAnalyticsRepository } from "../admin-analytics.repository.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const PREFIX = "it-w3-09-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

integration("admin analytics A-42 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: AdminAnalyticsRepository;

  async function cleanup(): Promise<void> {
    const organizationRows = await connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(like(organizations.email, `${PREFIX}%`));
    const organizationIds = organizationRows.map((row) => row.id);

    if (organizationIds.length > 0) {
      await connection.db
        .delete(organizationVerifications)
        .where(
          inArray(organizationVerifications.organizationId, organizationIds),
        );
      await connection.db
        .delete(organizations)
        .where(inArray(organizations.id, organizationIds));
    }

    await connection.db
      .delete(students)
      .where(like(students.email, `${PREFIX}%`));
  }

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 6);
    repository = new AdminAnalyticsRepository(connection);
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("mengelompokkan per hari WIB dan mengecualikan akun terhapus dari totalStudents", async () => {
    const before = await repository.snapshot("2026-10-28", "2026-10-29");

    await connection.db.insert(students).values([
      {
        email: `${PREFIX}early-${randomUUID()}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Awal Hari WIB",
        createdAt: new Date("2026-10-27T17:30:00.000Z"),
      },
      {
        email: `${PREFIX}late-${randomUUID()}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Akhir Hari WIB",
        createdAt: new Date("2026-10-28T16:30:00.000Z"),
      },
      {
        email: `${PREFIX}next-${randomUUID()}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Hari Berikut WIB",
        createdAt: new Date("2026-10-28T17:30:00.000Z"),
      },
      {
        email: `${PREFIX}deleted-${randomUUID()}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Akun Terhapus",
        createdAt: new Date("2026-10-28T03:00:00.000Z"),
        deletedAt: new Date("2026-10-29T03:00:00.000Z"),
      },
      {
        email: `${PREFIX}outside-${randomUUID()}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Luar Rentang",
        createdAt: new Date("2026-10-27T16:59:59.999Z"),
      },
    ]);

    const [pendingOrganization] = await connection.db
      .insert(organizations)
      .values({
        email: `${PREFIX}org-${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "Organisasi Analitik",
        createdAt: new Date("2026-10-28T01:00:00.000Z"),
      })
      .returning({ id: organizations.id });

    await connection.db.insert(organizationVerifications).values({
      organizationId: pendingOrganization!.id,
      status: "PENDING",
    });

    const after = await repository.snapshot("2026-10-28", "2026-10-29");

    const delta = (date: string, field: "students" | "organizers") => {
      const beforeRow = before.daily.find((row) => row.date === date);
      const afterRow = after.daily.find((row) => row.date === date);

      return (afterRow?.[field] ?? 0) - (beforeRow?.[field] ?? 0);
    };

    // 17:30Z tanggal 27 = 00:30 WIB tanggal 28; 16:30Z tanggal 28 = 23:30
    // WIB tanggal 28; 17:30Z tanggal 28 = 00:30 WIB tanggal 29.
    expect(delta("2026-10-28", "students")).toBe(3);
    expect(delta("2026-10-28", "organizers")).toBe(1);
    expect(delta("2026-10-29", "students")).toBe(1);

    // Empat akun baru masih aktif, satu akun terhapus lunak tidak dihitung.
    expect(after.totalStudents - before.totalStudents).toBe(4);
    expect(after.pendingVerifications - before.pendingVerifications).toBe(1);

    expect(after.daily.every((row) => row.date >= "2026-10-28")).toBe(true);
    expect(after.daily.every((row) => row.date <= "2026-10-29")).toBe(true);
    expect(after.daily.map((row) => row.date)).toEqual(
      [...after.daily.map((row) => row.date)].sort(),
    );
  });
});
