import { randomUUID } from "node:crypto";
import {
  createDb,
  eventRegistrations,
  events,
  organizations,
  students,
  type NewEvent,
} from "@ruang-tumbuh/db";
import {
  CreateRegistrationRequestSchema,
  RegistrantListQuerySchema,
  RejectRegistrantRequestSchema,
} from "@ruang-tumbuh/shared";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { EmailProducer } from "../../../common/email/email-producer.service.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type { StorageService } from "../../uploads/storage.service.js";
import { RegistrationsRepository } from "../registrations.repository.js";
import { RegistrationsService } from "../registrations.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w3-05-o-";
const STUDENT_PREFIX = "it-w3-05-s-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

const DAY = 24 * 60 * 60 * 1000;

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
  deletedAt?: Date | null;
}

integration("registrations A-31 sampai A-33 (PostgreSQL)", () => {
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
        requiresSelection: options.requiresSelection ?? true,
        dynamicFormSchema: options.dynamicFormSchema ?? [],
        status,
        publishedAt: isDraft ? null : new Date(now),
        cancellationReason: options.cancellationReason ?? null,
        cancelledAt: status === "CANCELLED" ? new Date(now) : null,
        deletedAt: options.deletedAt ?? null,
      })
      .returning({ id: events.id });

    return created!.id;
  }

  async function insertRegistration(
    eventId: string,
    studentId: string,
    status: "PENDING" | "REGISTERED" | "ATTENDED" | "REJECTED" | "CANCELLED",
    registrationDate = new Date(),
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
        decidedAt:
          status === "REJECTED" || status === "ATTENDED"
            ? new Date()
            : null,
        decisionNote,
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

  async function readRegistration(registrationId: string) {
    const [row] = await connection.db
      .select({
        status: eventRegistrations.status,
        decidedAt: eventRegistrations.decidedAt,
        decisionNote: eventRegistrations.decisionNote,
        cancelledAt: eventRegistrations.cancelledAt,
      })
      .from(eventRegistrations)
      .where(eq(eventRegistrations.id, registrationId));

    return row!;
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

  it("A-31 menampilkan PENDING lebih dulu, counts, dan meta.event", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const pendingStudent = await createStudentAccount("Nabila Rahma");
    const registeredStudent = await createStudentAccount("Budi Santoso", null);
    const attendedStudent = await createStudentAccount("Citra Dewi", "2206011111");
    const eventId = await createEvent(organizer.id, {
      maxQuota: 10,
      currentRegistered: 2,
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

    await insertRegistration(
      eventId,
      registeredStudent.id,
      "REGISTERED",
      new Date(Date.now() - 3_000),
    );
    await insertRegistration(
      eventId,
      attendedStudent.id,
      "ATTENDED",
      new Date(Date.now() - 2_000),
    );
    await insertRegistration(
      eventId,
      pendingStudent.id,
      "PENDING",
      new Date(Date.now() - 1_000),
    );

    const result = await service.listRegistrants(
      organizer,
      eventId,
      RegistrantListQuerySchema.parse({}),
    );

    expect(result.data.map((item) => item.status)).toEqual([
      "PENDING",
      "ATTENDED",
      "REGISTERED",
    ]);
    expect(result.data[0]).toMatchObject({
      status: "PENDING",
      student: {
        fullName: "Nabila Rahma",
        email: pendingStudent.email,
        nim: "2206012345",
      },
    });
    expect(result.data[0]).not.toHaveProperty("studentId");
    expect(result.meta).toMatchObject({
      page: 1,
      pageSize: 20,
      totalItems: 3,
      totalPages: 1,
      counts: { all: 3, PENDING: 1, REGISTERED: 2, REJECTED: 0, CANCELLED: 0 },
      event: {
        id: eventId,
        title: "Seminar Karier",
        requiresSelection: true,
        maxQuota: 10,
        currentRegistered: 2,
        status: "PUBLISHED",
        displayStatus: "OPEN",
      },
    });
    expect(result.meta.event.dynamicFormSchema).toHaveLength(1);

    const registered = await service.listRegistrants(
      organizer,
      eventId,
      RegistrantListQuerySchema.parse({ status: "REGISTERED" }),
    );
    expect(registered.meta.totalItems).toBe(2);
    expect(registered.data.map((item) => item.status)).toEqual([
      "ATTENDED",
      "REGISTERED",
    ]);
  });

  it("A-31 mengizinkan acara DRAFT tetapi menolak acara terhapus atau bukan miliknya", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const otherOrganizer = await createOrganizer("BEM Fakultas");
    const student = await createStudentAccount();

    const draftId = await createEvent(organizer.id, { status: "DRAFT" });
    await insertRegistration(draftId, student.id, "PENDING");

    const draft = await service.listRegistrants(
      organizer,
      draftId,
      RegistrantListQuerySchema.parse({}),
    );
    expect(draft.meta.event.displayStatus).toBe("DRAFT");
    expect(draft.meta.totalItems).toBe(1);

    const deletedId = await createEvent(organizer.id, {
      status: "DRAFT",
      deletedAt: new Date(),
    });
    await expect(
      service.listRegistrants(
        organizer,
        deletedId,
        RegistrantListQuerySchema.parse({}),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

    const ownId = await createEvent(organizer.id);
    await expect(
      service.listRegistrants(
        otherOrganizer,
        ownId,
        RegistrantListQuerySchema.parse({}),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });
  });

  it("A-32 menerima PENDING, memakai kursi, dan mengantrekan email", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const student = await createStudentAccount();
    const eventId = await createEvent(organizer.id, {
      maxQuota: 5,
      currentRegistered: 1,
    });
    const registrationId = await insertRegistration(
      eventId,
      student.id,
      "PENDING",
    );

    const result = await service.accept(organizer, eventId, registrationId);

    expect(result).toMatchObject({
      id: registrationId,
      status: "REGISTERED",
      decidedAt: expect.any(String),
      decisionNote: null,
      student: { fullName: "Mahasiswa Uji" },
    });
    expect(result).not.toHaveProperty("studentId");

    const saved = await readRegistration(registrationId);
    expect(saved.status).toBe("REGISTERED");
    expect(saved.decidedAt).not.toBeNull();
    expect((await readEvent(eventId)).currentRegistered).toBe(2);

    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-accepted",
      student.id,
      registrationId,
      expect.any(Number),
    );
  });

  it("A-33 menolak PENDING (final) tanpa mengubah kuota dan menyimpan catatan", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const student = await createStudentAccount();
    const eventId = await createEvent(organizer.id, {
      maxQuota: 5,
      currentRegistered: 1,
    });
    const registrationId = await insertRegistration(
      eventId,
      student.id,
      "PENDING",
    );

    const result = await service.reject(
      organizer,
      eventId,
      registrationId,
      RejectRegistrantRequestSchema.parse({ note: "  Kuota prioritas.  " }),
    );

    expect(result).toMatchObject({
      status: "REJECTED",
      decidedAt: expect.any(String),
      decisionNote: "Kuota prioritas.",
    });

    const saved = await readRegistration(registrationId);
    expect(saved.status).toBe("REJECTED");
    expect(saved.decisionNote).toBe("Kuota prioritas.");
    expect(saved.decidedAt).not.toBeNull();
    expect((await readEvent(eventId)).currentRegistered).toBe(1);

    expect(email.enqueueRegistration).toHaveBeenCalledWith(
      "registration-rejected",
      student.id,
      registrationId,
      expect.any(Number),
    );

    // REJECTED bersifat final: A-15 menolak pendaftaran ulang.
    await expect(
      service.register(
        student,
        eventId,
        CreateRegistrationRequestSchema.parse({}),
      ),
    ).rejects.toMatchObject({ code: "REGISTRATION_REJECTED" });
  });

  it("A-32 mengikuti urutan galat final BACKEND 6.3", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const otherOrganizer = await createOrganizer("BEM Fakultas");
    const student = await createStudentAccount();
    const now = Date.now();

    // 404: bukan milik pemanggil.
    const foreignEvent = await createEvent(otherOrganizer.id);
    const foreignRegistration = await insertRegistration(
      foreignEvent,
      student.id,
      "PENDING",
    );
    await expect(
      service.accept(organizer, foreignEvent, foreignRegistration),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

    // 404: acara DRAFT.
    const draftId = await createEvent(organizer.id, { status: "DRAFT" });
    const draftRegistration = await insertRegistration(
      draftId,
      student.id,
      "PENDING",
    );
    await expect(
      service.accept(organizer, draftId, draftRegistration),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

    // 404: registrationId milik acara lain.
    const ownEvent = await createEvent(organizer.id);
    const otherEventRegistration = await insertRegistration(
      ownEvent,
      student.id,
      "PENDING",
    );
    const anotherEvent = await createEvent(organizer.id);
    await expect(
      service.accept(organizer, anotherEvent, otherEventRegistration),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

    // EVENT_CANCELLED mendahului SELECTION_NOT_ENABLED.
    const cancelledId = await createEvent(organizer.id, {
      status: "CANCELLED",
      requiresSelection: false,
      cancellationReason: "Pembicara berhalangan.",
    });
    const cancelledRegistration = await insertRegistration(
      cancelledId,
      student.id,
      "PENDING",
    );
    await expect(
      service.accept(organizer, cancelledId, cancelledRegistration),
    ).rejects.toMatchObject({ code: "EVENT_CANCELLED", httpStatus: 409 });

    // EVENT_ENDED mendahului REGISTRATION_NOT_PENDING.
    const endedId = await createEvent(organizer.id, {
      eventDate: new Date(now - DAY),
      registrationDeadline: new Date(now - 2 * DAY),
    });
    const endedRegistration = await insertRegistration(
      endedId,
      student.id,
      "REGISTERED",
    );
    await expect(
      service.accept(organizer, endedId, endedRegistration),
    ).rejects.toMatchObject({ code: "EVENT_ENDED", httpStatus: 409 });

    // SELECTION_NOT_ENABLED mendahului REGISTRATION_NOT_PENDING.
    const noSelectionId = await createEvent(organizer.id, {
      requiresSelection: false,
    });
    const noSelectionRegistration = await insertRegistration(
      noSelectionId,
      student.id,
      "REGISTERED",
    );
    await expect(
      service.accept(organizer, noSelectionId, noSelectionRegistration),
    ).rejects.toMatchObject({ code: "SELECTION_NOT_ENABLED", httpStatus: 409 });

    // REGISTRATION_NOT_PENDING mendahului QUOTA_FULL.
    const fullId = await createEvent(organizer.id, {
      maxQuota: 1,
      currentRegistered: 1,
    });
    const registeredId = await insertRegistration(
      fullId,
      student.id,
      "REGISTERED",
    );
    await expect(
      service.accept(organizer, fullId, registeredId),
    ).rejects.toMatchObject({ code: "REGISTRATION_NOT_PENDING" });

    const quotaFullId = await createEvent(organizer.id, {
      maxQuota: 1,
      currentRegistered: 1,
    });
    const quotaRegistration = await insertRegistration(
      quotaFullId,
      student.id,
      "PENDING",
    );
    await expect(
      service.accept(organizer, quotaFullId, quotaRegistration),
    ).rejects.toMatchObject({ code: "QUOTA_FULL", httpStatus: 409 });

    expect((await readEvent(quotaFullId)).currentRegistered).toBe(1);
    expect(email.enqueueRegistration).not.toHaveBeenCalled();
  });

  it("A-33 mengikuti urutan galat yang sama tanpa QUOTA_FULL", async () => {
    await cleanup();
    const organizer = await createOrganizer();
    const student = await createStudentAccount();
    const now = Date.now();

    const endedId = await createEvent(organizer.id, {
      eventDate: new Date(now - DAY),
      registrationDeadline: new Date(now - 2 * DAY),
    });
    const endedRegistration = await insertRegistration(
      endedId,
      student.id,
      "PENDING",
    );
    await expect(
      service.reject(
        organizer,
        endedId,
        endedRegistration,
        RejectRegistrantRequestSchema.parse({}),
      ),
    ).rejects.toMatchObject({ code: "EVENT_ENDED" });

    const noSelectionId = await createEvent(organizer.id, {
      requiresSelection: false,
    });
    const noSelectionRegistration = await insertRegistration(
      noSelectionId,
      student.id,
      "PENDING",
    );
    await expect(
      service.reject(
        organizer,
        noSelectionId,
        noSelectionRegistration,
        RejectRegistrantRequestSchema.parse({}),
      ),
    ).rejects.toMatchObject({ code: "SELECTION_NOT_ENABLED" });

    const fullId = await createEvent(organizer.id, {
      maxQuota: 1,
      currentRegistered: 1,
    });
    const fullRegistration = await insertRegistration(
      fullId,
      student.id,
      "PENDING",
    );
    const rejected = await service.reject(
      organizer,
      fullId,
      fullRegistration,
      RejectRegistrantRequestSchema.parse({}),
    );
    expect(rejected.status).toBe("REJECTED");
    expect((await readEvent(fullId)).currentRegistered).toBe(1);
  });

  it(
    "dua terima paralel untuk kursi terakhir menghasilkan satu QUOTA_FULL",
    async () => {
      await cleanup();
      const organizer = await createOrganizer();
      const first = await createStudentAccount("Mahasiswa Satu");
      const second = await createStudentAccount("Mahasiswa Dua");
      const eventId = await createEvent(organizer.id, {
        maxQuota: 1,
        currentRegistered: 0,
      });
      const firstId = await insertRegistration(eventId, first.id, "PENDING");
      const secondId = await insertRegistration(eventId, second.id, "PENDING");

      const results = await Promise.allSettled([
        repository.accept(organizer.id, eventId, firstId, new Date()),
        repository.accept(organizer.id, eventId, secondId, new Date()),
      ]);

      const fulfilled = results.filter(
        (result) => result.status === "fulfilled",
      );
      const rejected = results.filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      );

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0]!.reason).toMatchObject({ code: "QUOTA_FULL" });
      expect((await readEvent(eventId)).currentRegistered).toBe(1);

      const rows = await connection.db
        .select({ status: eventRegistrations.status })
        .from(eventRegistrations)
        .where(eq(eventRegistrations.eventId, eventId));
      expect(rows.filter((row) => row.status === "REGISTERED")).toHaveLength(1);
      expect(rows.filter((row) => row.status === "PENDING")).toHaveLength(1);
    },
    30_000,
  );
});
