import { randomUUID } from "node:crypto";
import { createDb, students } from "@ruang-tumbuh/db";
import { UpdateStudentProfileRequestSchema } from "@ruang-tumbuh/shared";
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import { StudentsRepository } from "../students.repository.js";
import { StudentsService } from "../students.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w3-08-s-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

integration("students A-13/A-14 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let service: StudentsService;

  async function cleanup(): Promise<void> {
    await connection.db
      .delete(students)
      .where(like(students.email, `${EMAIL_PREFIX}%`));
  }

  async function createStudent(
    options: {
      fullName?: string;
      nim?: string | null;
      deletedAt?: Date | null;
    } = {},
  ): Promise<AuthenticatedAccount> {
    const email = `${EMAIL_PREFIX}${randomUUID()}@student.walisongo.ac.id`;
    const [row] = await connection.db
      .insert(students)
      .values({
        email,
        passwordHash: "argon2-hash",
        fullName: options.fullName ?? "Nabila Rahma",
        nim: options.nim === undefined ? "2206012345" : options.nim,
        emailVerifiedAt: new Date("2026-10-25T08:00:00.000Z"),
        deletedAt: options.deletedAt ?? null,
      })
      .returning({ id: students.id });

    return {
      id: row!.id,
      accountType: "STUDENT",
      role: "STUDENT",
      email,
      displayName: options.fullName ?? "Nabila Rahma",
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };
  }

  beforeAll(() => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    service = new StudentsService(new StudentsRepository(connection));
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("A-13 mengembalikan profil tanpa kolom internal", async () => {
    await cleanup();
    const account = await createStudent();

    const result = await service.profile(account);

    expect(result).toMatchObject({
      id: account.id,
      email: account.email,
      fullName: "Nabila Rahma",
      nim: "2206012345",
      emailVerifiedAt: "2026-10-25T08:00:00.000Z",
    });
    expect(result).not.toHaveProperty("passwordHash");
    expect(result).not.toHaveProperty("deletedAt");
  });

  it("A-14 mengubah nama dan NIM", async () => {
    await cleanup();
    const account = await createStudent();

    const result = await service.updateProfile(
      account,
      UpdateStudentProfileRequestSchema.parse({
        fullName: "  Nabila Rahma Putri  ",
        nim: " 2206099999 ",
      }),
    );

    expect(result.fullName).toBe("Nabila Rahma Putri");
    expect(result.nim).toBe("2206099999");

    const [row] = await connection.db
      .select({ fullName: students.fullName, nim: students.nim })
      .from(students)
      .where(eq(students.id, account.id));
    expect(row).toEqual({
      fullName: "Nabila Rahma Putri",
      nim: "2206099999",
    });
  });

  it("A-14 menghapus NIM dengan null atau string kosong", async () => {
    await cleanup();
    const account = await createStudent();

    const viaNull = await service.updateProfile(
      account,
      UpdateStudentProfileRequestSchema.parse({ nim: null }),
    );
    expect(viaNull.nim).toBeNull();

    const withNim = await service.updateProfile(
      account,
      UpdateStudentProfileRequestSchema.parse({ nim: "2206011111" }),
    );
    expect(withNim.nim).toBe("2206011111");

    const viaEmpty = await service.updateProfile(
      account,
      UpdateStudentProfileRequestSchema.parse({ nim: "" }),
    );
    expect(viaEmpty.nim).toBeNull();
  });

  it("A-14 body kosong tidak mengubah data", async () => {
    await cleanup();
    const account = await createStudent({ nim: null });

    const result = await service.updateProfile(
      account,
      UpdateStudentProfileRequestSchema.parse({}),
    );

    expect(result.fullName).toBe("Nabila Rahma");
    expect(result.nim).toBeNull();
  });

  it("A-13/A-14 menjawab 404 untuk mahasiswa terhapus", async () => {
    await cleanup();
    const account = await createStudent({ deletedAt: new Date() });

    await expect(service.profile(account)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      service.updateProfile(
        account,
        UpdateStudentProfileRequestSchema.parse({ fullName: "Baru" }),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
