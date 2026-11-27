import { randomUUID } from "node:crypto";
import {
  createDb,
  eventRegistrations,
  events,
  organizations,
  students,
  type NewEvent,
} from "@ruang-tumbuh/db";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { EmailProducer } from "../../../common/email/email-producer.service.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import { CreateRegistrationRequestSchema } from "@ruang-tumbuh/shared";
import type { StorageService } from "../../uploads/storage.service.js";
import { RegistrationsRepository } from "../registrations.repository.js";
import { RegistrationsService } from "../registrations.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w3-04-o-";
const STUDENT_PREFIX = "it-w3-04-s-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

const DAY = 24 * 60 * 60 * 1000;

const FORM_FIELD = {
  field: "motivasi",
  label: "Motivasi",
  type: "textarea" as const,
  required: true,
  options: null,
};

interface TestEventOptions {
  title?: string;
  status?: NewEvent["status"];
  eventDate?: Date | null;
  registrationDeadline?: Date | null;
  maxQuota?: number | null;
  currentRegistered?: number;
  requiresSelection?: boolean;
  dynamicFormSchema?: NewEvent["dynamicFormSchema"];
  cancellationReason?: string | null;
}

integration("registrations A-15 sampai A-18 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: RegistrationsRepository;
  let service: RegistrationsService;
  let email: { enqueueRegistration: ReturnType<typeof vi.fn> };

  async function cleanup(): Promise<void> {
    email.enqueueRegistration.mockClear();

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

  async function createOrganization(): Promise<string> {
    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HIMTI UIN Walisongo",
        emailVerifiedAt: new Date(),
        verificationStatus: "APPROVED",
      })
      .returning({ id: organizations.id });

    return organization!.id;
  }

  async function createStudentAccount(
    fullName = "Mahasiswa Uji",
    nim: string | null = "2206012345",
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

  async function createStudents(count: number): Promise<string[]> {
    const rows = await connection.db
      .insert(students)
      .values(
        Array.from({ length: count }, () => ({
          email: `${STUDENT_PREFIX}${randomUUID()}@student.walisongo.ac.id`,
          passwordHash: "argon2-hash",
          fullName: "Mahasiswa Uji",
          emailVerifiedAt: new Date(),
        })),
      )
      .returning({ id: students.id });

    return rows.map((row) => row.id);
  }

  async function createEvent(
    organizationId: string,
    options: TestEventOptions = {},
  ): Promise<string> {
    const now = Date.now();
    const status = options.status ?? "PUBLISHED";
    const isDraft = status === "DRAFT";
    const eventDate =
      options.eventDate === undefined
        ? isDraft
          ? null
          : new Date(now + 10 * DAY)
        : options.eventDate;
    const registrationDeadline =
      options.registrationDeadline === undefined
        ? isDraft
          ? null
          : new Date(now + 8 * DAY)
        : options.registrationDeadline;

    const [created] = await connection.db
      .insert(events)
      .values({
        organizerId: organizationId,
        title: options.title ?? "Seminar Karier",
        category: isDraft ? null : "SEMINAR",
        location: isDraft ? null : "Aula Kampus 3",
        description: isDraft ? null : "Deskripsi aman.",
        eventDate,
        registrationDeadline,
        maxQuota: options.maxQuota === undefined ? 100 : options.maxQuota,
        currentRegistered: options.currentRegistered ?? 0,
        requiresSelection: options.requiresSelection ?? false,
        dynamicFormSchema: options.dynamicFormSchema ?? [],
        status,
        publishedAt: isDraft ? null : new Date(now),
        cancellationReason: options.cancellationReason ?? null,
        cancelledAt: status === "CANCELLED" ? new Date(now) : null,
      })
      .returning({ id: events.id });

    return created!.id;
  }

  async function insertRegistration(
    eventId: string,
    studentId: string,
    status: "PENDING" | "REGISTERED" | "ATTENDED" | "REJECTED" | "CANCELLED",
    registrationDate = new Date(),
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
      })
      .returning({ id: eventRegistrations.id });

    return created!.id;
  }

  async function readEvent(eventId: string) {
    const [row] = await connection.db
      .select({
        currentRegistered: events.currentRegistered,
        status: events.status,
      })
      .from(events)
      .where(eq(events.id, eventId));

    return row!;
  }

  async function readRegistrations(eventId: string) {
    return connection.db
      .select({
        id: eventRegistrations.id,
        status: eventRegistrations.status,
        studentId: eventRegistrations.studentId,
      })
      .from(eventRegistrations)
      .where(eq(eventRegistrations.eventId, eventId));
  }

  function request(dynamicFormResponses?: Record<string, unknown>) {
    return CreateRegistrationRequestSchema.parse(
      dynamicFormResponses ? { dynamicFormResponses } : {},
    );
  }

  beforeAll(() => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    repository = new RegistrationsRepository(connection);
    email = { enqueueRegistration: vi.fn(async () => true) };

    service = new RegistrationsService(
      repository,
      {
        publicUrl: () => null,
      } as unknown as StorageService,
      {
        assertWithin: vi.fn(async () => undefined),
      } as unknown as RateLimitService,
      email as unknown as EmailProducer,
    );
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("A-15 tanpa seleksi: REGISTERED, kuota +1, email setelah commit", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount();
    const eventId = await createEvent(organizationId, { maxQuota: 5 });

    const result = await service.register(account, eventId, request());

    expect(result).toMatchObject({
      status: "REGISTERED",
      cancelledAt: null,
      decidedAt: null,
      decisionNote: null,
      dynamicFormResponses: {},
      event: {
        id: eventId,
        title: "Seminar Karier",
        status: "PUBLISHED",
        organizer: { name: "HIMTI UIN Walisongo" },
      },
    });
    expect(result).not.toHaveProperty("studentId");

    const event = await readEvent(eventId);
    expect(event.currentRegistered).toBe(1);

    const registrations = await readRegistrations(eventId);
    expect(registrations).toHaveLength(1);
    expect(registrations[0]).toMatchObject({
      id: result.id,
      status: "REGISTERED",
      studentId: account.id,
    });

    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-confirmed",
      account.id,
      result.id,
      expect.any(Number),
    );
  });

  it("A-15 dengan seleksi: PENDING tanpa memakai kuota", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount();
    const eventId = await createEvent(organizationId, {
      requiresSelection: true,
      maxQuota: 2,
    });

    const result = await service.register(account, eventId, request());

    expect(result.status).toBe("PENDING");
    expect((await readEvent(eventId)).currentRegistered).toBe(0);
    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-submitted",
      account.id,
      result.id,
      expect.any(Number),
    );
  });

  it("A-15 mengikuti urutan galat final BACKEND 6.2", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount();
    const now = Date.now();

    const draftId = await createEvent(organizationId, { status: "DRAFT" });
    await expect(
      service.register(account, draftId, request()),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

    await expect(
      service.register(account, randomUUID(), request()),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const cancelledId = await createEvent(organizationId, {
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan.",
    });
    await expect(
      service.register(account, cancelledId, request()),
    ).rejects.toMatchObject({ code: "EVENT_CANCELLED", httpStatus: 409 });

    const closedId = await createEvent(organizationId, {
      registrationDeadline: new Date(now - DAY),
      eventDate: new Date(now + 5 * DAY),
    });
    await expect(
      service.register(account, closedId, request()),
    ).rejects.toMatchObject({ code: "REGISTRATION_CLOSED" });

    // Pendaftaran aktif didahulukan dari QUOTA_FULL.
    const fullWithExistingId = await createEvent(organizationId, {
      maxQuota: 1,
      currentRegistered: 1,
    });
    await insertRegistration(fullWithExistingId, account.id, "REGISTERED");
    await expect(
      service.register(account, fullWithExistingId, request()),
    ).rejects.toMatchObject({ code: "ALREADY_REGISTERED" });

    const rejectedId = await createEvent(organizationId);
    await insertRegistration(rejectedId, account.id, "REJECTED");
    await expect(
      service.register(account, rejectedId, request()),
    ).rejects.toMatchObject({ code: "REGISTRATION_REJECTED" });

    const fullId = await createEvent(organizationId, {
      maxQuota: 1,
      currentRegistered: 1,
    });
    await expect(
      service.register(account, fullId, request()),
    ).rejects.toMatchObject({ code: "QUOTA_FULL" });

    const formId = await createEvent(organizationId, {
      dynamicFormSchema: [FORM_FIELD],
    });
    await expect(
      service.register(account, formId, request({ lain: "asing" })),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: expect.arrayContaining([
        expect.objectContaining({
          field: "dynamicFormResponses.lain",
          code: "ANSWER_INVALID",
        }),
        expect.objectContaining({
          field: "dynamicFormResponses.motivasi",
          code: "ANSWER_INVALID",
        }),
      ]),
    });

    expect(await readRegistrations(formId)).toHaveLength(0);
    expect((await readEvent(formId)).currentRegistered).toBe(0);
  });

  it("A-15 memvalidasi jawaban terhadap skema form acara", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount();
    const eventId = await createEvent(organizationId, {
      dynamicFormSchema: [FORM_FIELD],
    });

    const result = await service.register(
      account,
      eventId,
      request({ motivasi: "  Ingin belajar.  " }),
    );

    expect(result.dynamicFormResponses).toEqual({
      motivasi: "Ingin belajar.",
    });
  });

  it("A-15 daftar ulang memulihkan baris CANCELLED yang sama", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount();
    const eventId = await createEvent(organizationId, { maxQuota: 5 });
    const originalDate = new Date(Date.now() - DAY);
    const registrationId = await insertRegistration(
      eventId,
      account.id,
      "CANCELLED",
      originalDate,
    );
    await connection.db
      .update(eventRegistrations)
      .set({ decisionNote: "Catatan lama", decidedAt: new Date() })
      .where(eq(eventRegistrations.id, registrationId));

    const result = await service.register(account, eventId, request());

    expect(result.id).toBe(registrationId);
    expect(result.status).toBe("REGISTERED");
    expect(result.cancelledAt).toBeNull();
    expect(result.decidedAt).toBeNull();
    expect(result.decisionNote).toBeNull();
    expect(new Date(result.registrationDate).getTime()).toBeGreaterThan(
      originalDate.getTime(),
    );

    const registrations = await readRegistrations(eventId);
    expect(registrations).toHaveLength(1);
    expect(registrations[0]!.id).toBe(registrationId);
    expect((await readEvent(eventId)).currentRegistered).toBe(1);
  });

  it("A-16 memfilter status, eventId, dan menghitung counts", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount();
    const other = await createStudentAccount("Mahasiswa Lain", null);
    const firstEvent = await createEvent(organizationId, { title: "Acara Satu" });
    const secondEvent = await createEvent(organizationId, {
      title: "Acara Dua",
    });
    const thirdEvent = await createEvent(organizationId, {
      title: "Acara Tiga",
    });
    const fourthEvent = await createEvent(organizationId, {
      title: "Acara Empat",
    });
    const otherEvent = await createEvent(organizationId, {
      title: "Acara Lain",
    });

    await insertRegistration(
      firstEvent,
      account.id,
      "PENDING",
      new Date(Date.now() - 4_000),
    );
    await insertRegistration(
      secondEvent,
      account.id,
      "ATTENDED",
      new Date(Date.now() - 3_000),
    );
    await insertRegistration(
      thirdEvent,
      account.id,
      "REJECTED",
      new Date(Date.now() - 2_000),
    );
    await insertRegistration(
      fourthEvent,
      account.id,
      "CANCELLED",
      new Date(Date.now() - 1_000),
    );
    await insertRegistration(otherEvent, other.id, "REGISTERED");

    const all = await service.list(account, { page: 1, pageSize: 20 });
    expect(all.meta).toMatchObject({
      totalItems: 4,
      totalPages: 1,
      counts: {
        all: 4,
        PENDING: 1,
        REGISTERED: 1,
        REJECTED: 1,
        CANCELLED: 1,
      },
    });
    expect(all.data.map((item) => item.status)).toEqual([
      "CANCELLED",
      "REJECTED",
      "ATTENDED",
      "PENDING",
    ]);

    const registered = await service.list(account, {
      page: 1,
      pageSize: 20,
      status: "REGISTERED",
    });
    expect(registered.meta.totalItems).toBe(1);
    expect(registered.data[0]!.status).toBe("ATTENDED");

    const forEvent = await service.list(account, {
      page: 1,
      pageSize: 20,
      eventId: firstEvent,
    });
    expect(forEvent.meta.totalItems).toBe(1);
    expect(forEvent.meta.counts.all).toBe(1);
    expect(forEvent.data.map((item) => item.event.id)).toEqual([firstEvent]);
  });

  it("A-17 menyusun tiket dan menolak pendaftaran milik mahasiswa lain", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount("Nabila Rahma", "2206012345");
    const other = await createStudentAccount("Mahasiswa Lain", null);
    const eventId = await createEvent(organizationId);
    const registrationId = await insertRegistration(
      eventId,
      account.id,
      "REGISTERED",
    );

    const detail = await service.get(account, registrationId);
    expect(detail.student).toEqual({
      fullName: "Nabila Rahma",
      nim: "2206012345",
    });
    expect(detail.ticket).toEqual({
      code: `RT-${registrationId.replaceAll("-", "").slice(0, 12).toUpperCase()}`,
      available: true,
    });

    await expect(
      service.get(other, registrationId),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

    const pendingId = await insertRegistration(eventId, other.id, "PENDING");
    const pending = await service.get(other, pendingId);
    expect(pending.ticket).toEqual({ code: null, available: false });
  });

  it("A-18 membatalkan REGISTERED dan PENDING dengan aturan kuota", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount();

    const registeredEvent = await createEvent(organizationId, {
      maxQuota: 5,
      currentRegistered: 1,
    });
    const registeredId = await insertRegistration(
      registeredEvent,
      account.id,
      "REGISTERED",
    );

    const registered = await service.cancel(account, registeredId);
    expect(registered.status).toBe("CANCELLED");
    expect(registered.cancelledAt).not.toBeNull();
    expect((await readEvent(registeredEvent)).currentRegistered).toBe(0);
    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-cancelled",
      account.id,
      registeredId,
      expect.any(Number),
    );

    const pendingEvent = await createEvent(organizationId, {
      requiresSelection: true,
      maxQuota: 5,
    });
    const pendingId = await insertRegistration(
      pendingEvent,
      account.id,
      "PENDING",
    );

    const pending = await service.cancel(account, pendingId);
    expect(pending.status).toBe("CANCELLED");
    expect((await readEvent(pendingEvent)).currentRegistered).toBe(0);
  });

  it("A-18 menolak status dan acara yang tidak dapat dibatalkan", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const account = await createStudentAccount();
    const other = await createStudentAccount("Mahasiswa Lain", null);
    const now = Date.now();

    const rejectedEvent = await createEvent(organizationId);
    const rejectedId = await insertRegistration(
      rejectedEvent,
      account.id,
      "REJECTED",
    );
    await expect(
      service.cancel(account, rejectedId),
    ).rejects.toMatchObject({ code: "REGISTRATION_NOT_CANCELLABLE" });

    const cancelledEvent = await createEvent(organizationId);
    const cancelledId = await insertRegistration(
      cancelledEvent,
      account.id,
      "CANCELLED",
    );
    await expect(
      service.cancel(account, cancelledId),
    ).rejects.toMatchObject({ code: "REGISTRATION_NOT_CANCELLABLE" });

    const cancelledEventId = await createEvent(organizationId, {
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan.",
    });
    const onCancelledEvent = await insertRegistration(
      cancelledEventId,
      account.id,
      "REGISTERED",
    );
    await expect(
      service.cancel(account, onCancelledEvent),
    ).rejects.toMatchObject({ code: "REGISTRATION_NOT_CANCELLABLE" });

    const endedEvent = await createEvent(organizationId, {
      registrationDeadline: new Date(now - 2 * DAY),
      eventDate: new Date(now - DAY),
    });
    const onEndedEvent = await insertRegistration(
      endedEvent,
      account.id,
      "REGISTERED",
    );
    await expect(
      service.cancel(account, onEndedEvent),
    ).rejects.toMatchObject({ code: "REGISTRATION_NOT_CANCELLABLE" });

    const ownEvent = await createEvent(organizationId);
    const ownId = await insertRegistration(ownEvent, account.id, "REGISTERED");
    await expect(service.cancel(other, ownId)).rejects.toMatchObject({
      code: "NOT_FOUND",
      httpStatus: 404,
    });
  });

  it(
    "50 daftar paralel pada kuota 5 menghasilkan tepat 5 pendaftar",
    async () => {
      await cleanup();
      const organizationId = await createOrganization();
      const eventId = await createEvent(organizationId, { maxQuota: 5 });
      const studentIds = await createStudents(50);

      const results = await Promise.allSettled(
        studentIds.map((studentId) =>
          repository.register(studentId, eventId, undefined, new Date()),
        ),
      );

      const fulfilled = results.filter(
        (result) => result.status === "fulfilled",
      );
      const rejected = results.filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      );

      expect(fulfilled).toHaveLength(5);
      expect(rejected).toHaveLength(45);
      for (const result of rejected) {
        expect(result.reason).toMatchObject({ code: "QUOTA_FULL" });
      }

      expect((await readEvent(eventId)).currentRegistered).toBe(5);
      const registrations = await readRegistrations(eventId);
      expect(registrations).toHaveLength(5);
      expect(
        registrations.every((row) => row.status === "REGISTERED"),
      ).toBe(true);
    },
    30_000,
  );

  it(
    "batal dan daftar bersamaan tidak menghasilkan baris ganda",
    async () => {
      await cleanup();
      const organizationId = await createOrganization();
      const account = await createStudentAccount();
      const eventId = await createEvent(organizationId, {
        maxQuota: 5,
        currentRegistered: 1,
      });
      const registrationId = await insertRegistration(
        eventId,
        account.id,
        "REGISTERED",
      );

      const results = await Promise.allSettled([
        repository.cancel(account.id, registrationId, new Date()),
        repository.register(account.id, eventId, undefined, new Date()),
      ]);

      const registrations = await readRegistrations(eventId);
      expect(registrations).toHaveLength(1);
      expect(registrations[0]!.id).toBe(registrationId);

      const activeRows = registrations.filter(
        (row) => row.status === "REGISTERED" || row.status === "ATTENDED",
      );
      expect((await readEvent(eventId)).currentRegistered).toBe(
        activeRows.length,
      );

      // Salah satu operasi boleh gagal (ALREADY_REGISTERED atau
      // REGISTRATION_NOT_CANCELLABLE), tetapi tidak boleh keduanya gagal
      // dengan baris ganda.
      expect(
        results.filter((result) => result.status === "fulfilled").length,
      ).toBeGreaterThanOrEqual(1);
    },
    30_000,
  );
});
