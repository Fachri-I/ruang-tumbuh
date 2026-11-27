import { randomUUID } from "node:crypto";
import {
  createDb,
  eventRegistrations,
  events,
  organizations,
  students,
  type NewEvent,
} from "@ruang-tumbuh/db";
import { ExportRegistrantsQuerySchema } from "@ruang-tumbuh/shared";
import { inArray, like } from "drizzle-orm";
import ExcelJS from "exceljs";
import type { Readable } from "node:stream";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import { RegistrationsRepository } from "../../registrations/registrations.repository.js";
import { ExportsService } from "../exports.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w3-07-o-";
const STUDENT_PREFIX = "it-w3-07-s-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

const DAY = 24 * 60 * 60 * 1000;

interface TestEventOptions {
  title?: string;
  status?: NewEvent["status"];
  dynamicFormSchema?: NewEvent["dynamicFormSchema"];
  deletedAt?: Date | null;
}

async function readStream(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];

  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string));
  }

  return Buffer.concat(chunks);
}

/** ExcelJS mendeklarasikan tipe `Buffer` sendiri; konversi hanya demi tipe. */
async function loadWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );

  return workbook;
}

integration("exports A-34 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let service: ExportsService;

  async function cleanup(): Promise<void> {
    const organizationRows = await connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    const organizationIds = organizationRows.map((row) => row.id);

    const studentRows = await connection.db
      .select({ id: students.id })
      .from(students)
      .where(like(students.email, `${STUDENT_PREFIX}%`));
    const studentIds = studentRows.map((row) => row.id);

    const eventRows =
      organizationIds.length > 0
        ? await connection.db
            .select({ id: events.id })
            .from(events)
            .where(inArray(events.organizerId, organizationIds))
        : [];
    const eventIds = eventRows.map((row) => row.id);

    if (eventIds.length > 0) {
      await connection.db
        .delete(eventRegistrations)
        .where(inArray(eventRegistrations.eventId, eventIds));
    }

    if (studentIds.length > 0) {
      await connection.db
        .delete(eventRegistrations)
        .where(inArray(eventRegistrations.studentId, studentIds));
    }

    if (eventIds.length > 0) {
      await connection.db.delete(events).where(inArray(events.id, eventIds));
    }

    if (organizationIds.length > 0) {
      await connection.db
        .delete(organizations)
        .where(inArray(organizations.id, organizationIds));
    }

    if (studentIds.length > 0) {
      await connection.db
        .delete(students)
        .where(inArray(students.id, studentIds));
    }
  }

  async function createOrganizer(
    name = "HIMTI UIN Walisongo",
  ): Promise<AuthenticatedAccount> {
    const emailAddress = `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`;
    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: emailAddress,
        passwordHash: "argon2-hash",
        name,
        emailVerifiedAt: new Date(),
        verificationStatus: "APPROVED",
      })
      .returning({ id: organizations.id });

    return {
      id: organization!.id,
      accountType: "ORGANIZER",
      role: "ORGANIZER",
      email: emailAddress,
      displayName: name,
      emailVerified: true,
      verificationStatus: "APPROVED",
      hasSubmission: true,
      passwordChangedAt: null,
    };
  }

  async function createStudentAccount(
    fullName: string,
    nim: string | null,
  ): Promise<AuthenticatedAccount> {
    const emailAddress = `${STUDENT_PREFIX}${randomUUID()}@student.walisongo.ac.id`;
    const [student] = await connection.db
      .insert(students)
      .values({
        email: emailAddress,
        passwordHash: "argon2-hash",
        fullName,
        nim,
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id });

    return {
      id: student!.id,
      accountType: "STUDENT",
      role: "STUDENT",
      email: emailAddress,
      displayName: fullName,
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };
  }

  async function createEvent(
    organizationId: string,
    options: TestEventOptions = {},
  ): Promise<string> {
    const now = Date.now();
    const status = options.status ?? "PUBLISHED";

    const [created] = await connection.db
      .insert(events)
      .values({
        organizerId: organizationId,
        title: options.title ?? "Seminar Karier",
        category: "SEMINAR",
        location: "Aula Kampus 3",
        description: "Deskripsi aman.",
        eventDate: new Date(now + 10 * DAY),
        registrationDeadline: new Date(now + 8 * DAY),
        maxQuota: 100,
        currentRegistered: 0,
        requiresSelection: true,
        dynamicFormSchema: options.dynamicFormSchema ?? [],
        status,
        publishedAt: status === "DRAFT" ? null : new Date(now),
        deletedAt: options.deletedAt ?? null,
      })
      .returning({ id: events.id });

    return created!.id;
  }

  async function insertRegistration(
    eventId: string,
    studentId: string,
    status: "PENDING" | "REGISTERED" | "ATTENDED" | "REJECTED" | "CANCELLED",
    registrationDate: Date,
    dynamicFormResponses: Record<string, unknown> = {},
    decisionNote: string | null = null,
  ): Promise<string> {
    const [created] = await connection.db
      .insert(eventRegistrations)
      .values({
        eventId,
        studentId,
        status,
        registrationDate,
        cancelledAt: status === "CANCELLED" ? new Date() : null,
        decidedAt: status === "REJECTED" ? new Date() : null,
        decisionNote,
        dynamicFormResponses,
      })
      .returning({ id: eventRegistrations.id });

    return created!.id;
  }

  beforeAll(() => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    service = new ExportsService(new RegistrationsRepository(connection), {
      assertWithin: vi.fn(async () => undefined),
    } as unknown as RateLimitService);
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("acara kosong tetap berisi kepala kolom dan BOM", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const eventId = await createEvent(organizer.id, {
      dynamicFormSchema: [
        {
          field: "alasan",
          label: "Alasan",
          type: "textarea",
          required: true,
          options: null,
        },
      ],
    });

    const file = await service.exportRegistrants(
      organizer,
      eventId,
      ExportRegistrantsQuerySchema.parse({ format: "csv" }),
    );
    const buffer = await readStream(file.stream);
    const lines = buffer.toString("utf8").split("\r\n");

    expect(buffer.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(lines[0]).toBe(
      "\uFEFFNo,Nama,Email,NIM,Status,Tanggal Daftar (WIB),Catatan Seleksi,Alasan",
    );
    expect(lines[1]).toBe("");
    expect(lines).toHaveLength(2);
  });

  it("mengekspor seluruh pendaftar, PENDING lebih dulu, dan mengamankan formula", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const pending = await createStudentAccount("Nabila Rahma", "2206012345");
    const registered = await createStudentAccount("Budi Santoso", null);
    const rejected = await createStudentAccount("Citra Dewi", "2206011111");
    const eventId = await createEvent(organizer.id, {
      dynamicFormSchema: [
        {
          field: "alasan",
          label: "Alasan",
          type: "text",
          required: true,
          options: null,
        },
        {
          field: "setuju",
          label: "Setuju",
          type: "checkbox",
          required: false,
          options: null,
        },
      ],
    });

    await insertRegistration(
      eventId,
      registered.id,
      "REGISTERED",
      new Date(Date.now() - 3_000),
      { alasan: "Ingin belajar", setuju: true },
    );
    await insertRegistration(
      eventId,
      rejected.id,
      "REJECTED",
      new Date(Date.now() - 2_000),
      { alasan: "=1+1", setuju: false },
      "Kuota terbatas.",
    );
    await insertRegistration(
      eventId,
      pending.id,
      "PENDING",
      new Date(Date.now() - 1_000),
      { alasan: "Belajar", setuju: true },
    );

    const file = await service.exportRegistrants(
      organizer,
      eventId,
      ExportRegistrantsQuerySchema.parse({ format: "csv" }),
    );
    const lines = (await readStream(file.stream))
      .toString("utf8")
      .replace(/^\uFEFF/, "")
      .split("\r\n")
      .filter((line) => line.length > 0);

    expect(lines).toHaveLength(4);
    expect(lines[1]).toContain("Nabila Rahma");
    expect(lines[1]).toContain("Menunggu");
    expect(lines[1]?.endsWith("Belajar,Ya")).toBe(true);
    expect(lines[2]).toContain("Citra Dewi");
    expect(lines[2]).toContain("Ditolak");
    expect(lines[2]).toContain("Kuota terbatas.");
    expect(lines[2]?.endsWith("'=1+1,Tidak")).toBe(true);
    expect(lines[3]).toContain("Budi Santoso");
    expect(lines[3]).toContain("Terdaftar");
    expect(lines[3]?.endsWith("Ingin belajar,Ya")).toBe(true);
  });

  it("filter status REGISTERED mencakup ATTENDED", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const registered = await createStudentAccount("Budi Santoso", null);
    const attended = await createStudentAccount("Citra Dewi", null);
    const pending = await createStudentAccount("Nabila Rahma", null);
    const eventId = await createEvent(organizer.id);

    await insertRegistration(eventId, registered.id, "REGISTERED", new Date());
    await insertRegistration(eventId, attended.id, "ATTENDED", new Date());
    await insertRegistration(eventId, pending.id, "PENDING", new Date());

    const file = await service.exportRegistrants(
      organizer,
      eventId,
      ExportRegistrantsQuerySchema.parse({
        format: "csv",
        status: "REGISTERED",
      }),
    );
    const text = (await readStream(file.stream))
      .toString("utf8")
      .replace(/^\uFEFF/, "");

    expect(text).toContain("Budi Santoso");
    expect(text).toContain("Citra Dewi");
    expect(text).not.toContain("Nabila Rahma");
  });

  it("acara milik penyelenggara lain atau terhapus dijawab 404", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const otherOrganizer = await createOrganizer("BEM UIN Walisongo");
    const otherEventId = await createEvent(otherOrganizer.id);
    const deletedEventId = await createEvent(organizer.id, {
      status: "DRAFT",
      deletedAt: new Date(),
    });

    await expect(
      service.exportRegistrants(
        organizer,
        otherEventId,
        ExportRegistrantsQuerySchema.parse({ format: "csv" }),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      service.exportRegistrants(
        organizer,
        deletedEventId,
        ExportRegistrantsQuerySchema.parse({ format: "csv" }),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("XLSX memuat baris dinamis sebagai teks", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const student = await createStudentAccount("Nabila Rahma", "2206012345");
    const eventId = await createEvent(organizer.id, {
      dynamicFormSchema: [
        {
          field: "alasan",
          label: "Alasan",
          type: "text",
          required: true,
          options: null,
        },
      ],
    });

    await insertRegistration(eventId, student.id, "PENDING", new Date(), {
      alasan: '=HYPERLINK("http://jahat")',
    });

    const file = await service.exportRegistrants(
      organizer,
      eventId,
      ExportRegistrantsQuerySchema.parse({ format: "xlsx" }),
    );
    const workbook = await loadWorkbook(await readStream(file.stream));
    const sheet = workbook.getWorksheet("Pendaftar");

    expect(sheet).toBeDefined();
    expect(sheet!.getCell(1, 8).value).toBe("Alasan");
    expect(sheet!.getCell(2, 2).value).toBe("Nabila Rahma");
    expect(sheet!.getCell(2, 8).value).toBe('\'=HYPERLINK("http://jahat")');
    expect(sheet!.getCell(2, 8).type).toBe(ExcelJS.ValueType.String);
    expect(sheet!.getCell(2, 8).formula).toBeUndefined();
  });
});
