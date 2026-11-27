import { randomUUID } from "node:crypto";
import {
  createDb,
  eventRegistrations,
  events,
  organizations,
  students,
  type NewEvent,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import { deriveDisplayStatus } from "@ruang-tumbuh/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EventsRepository } from "../../events/events.repository.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w3-08-o-";
const STUDENT_PREFIX = "it-w3-08-s-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

integration("organizations A-23 dashboard (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: EventsRepository;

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

  async function createOrganizer(name: string): Promise<string> {
    const [row] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name,
        emailVerifiedAt: new Date(),
        verificationStatus: "APPROVED",
      })
      .returning({ id: organizations.id });

    return row!.id;
  }

  async function createStudent(fullName: string): Promise<string> {
    const [row] = await connection.db
      .insert(students)
      .values({
        email: `${STUDENT_PREFIX}${randomUUID()}@student.walisongo.ac.id`,
        passwordHash: "argon2-hash",
        fullName,
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id });

    return row!.id;
  }

  async function createEvent(
    organizerId: string,
    values: Partial<NewEvent> & { updatedAt: Date },
  ): Promise<string> {
    const now = Date.now();
    const [row] = await connection.db
      .insert(events)
      .values({
        organizerId,
        title: "Seminar Karier",
        category: "SEMINAR",
        location: "Aula Kampus 3",
        description: "Deskripsi aman.",
        eventDate: new Date(now + 10 * DAY),
        registrationDeadline: new Date(now + 5 * DAY),
        maxQuota: 10,
        currentRegistered: 0,
        requiresSelection: true,
        dynamicFormSchema: [],
        status: "PUBLISHED",
        publishedAt: new Date(now),
        ...values,
      })
      .returning({ id: events.id });

    return row!.id;
  }

  async function insertRegistration(
    eventId: string,
    studentId: string,
    status: "PENDING" | "REGISTERED",
  ): Promise<void> {
    await connection.db.insert(eventRegistrations).values({
      eventId,
      studentId,
      status,
      registrationDate: new Date(),
    });
  }

  beforeAll(() => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    repository = new EventsRepository(connection);
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("menghitung sesuai definisi kontrak dan mengambil 5 acara terbaru", async () => {
    await cleanup();
    const now = Date.now();
    const organizerId = await createOrganizer("HIMTI UIN Walisongo");
    const otherOrganizerId = await createOrganizer("BEM UIN Walisongo");
    const first = await createStudent("Nabila Rahma");
    const second = await createStudent("Budi Santoso");
    const third = await createStudent("Citra Dewi");

    const open = await createEvent(organizerId, {
      title: "Seminar Terbuka",
      currentRegistered: 3,
      updatedAt: new Date(now - 1 * HOUR),
    });
    const quotaFull = await createEvent(organizerId, {
      title: "Workshop Penuh",
      maxQuota: 5,
      currentRegistered: 5,
      updatedAt: new Date(now - 2 * HOUR),
    });
    const closed = await createEvent(organizerId, {
      title: "Lomba Ditutup",
      registrationDeadline: new Date(now - 1 * DAY),
      eventDate: new Date(now + 10 * DAY),
      currentRegistered: 2,
      updatedAt: new Date(now - 3 * HOUR),
    });
    const ended = await createEvent(organizerId, {
      title: "Acara Selesai",
      registrationDeadline: new Date(now - 2 * DAY),
      eventDate: new Date(now - 1 * DAY),
      currentRegistered: 1,
      updatedAt: new Date(now - 4 * HOUR),
    });
    const draft = await createEvent(organizerId, {
      title: "Draf Baru",
      status: "DRAFT",
      category: null,
      location: null,
      description: null,
      eventDate: null,
      registrationDeadline: null,
      maxQuota: null,
      publishedAt: null,
      updatedAt: new Date(now - 5 * HOUR),
    });
    const cancelled = await createEvent(organizerId, {
      title: "Acara Batal",
      status: "CANCELLED",
      cancellationReason: "Kendala internal.",
      cancelledAt: new Date(now - 6 * HOUR),
      currentRegistered: 1,
      updatedAt: new Date(now - 6 * HOUR),
    });
    await createEvent(organizerId, {
      title: "Acara Terhapus",
      status: "DRAFT",
      category: null,
      location: null,
      description: null,
      eventDate: null,
      registrationDeadline: null,
      maxQuota: null,
      publishedAt: null,
      deletedAt: new Date(now),
      updatedAt: new Date(now),
    });
    const otherEvent = await createEvent(otherOrganizerId, {
      title: "Acara Organisasi Lain",
      updatedAt: new Date(now + 1 * HOUR),
    });

    await insertRegistration(open, first, "PENDING");
    await insertRegistration(open, second, "PENDING");
    await insertRegistration(open, third, "REGISTERED");
    await insertRegistration(quotaFull, first, "PENDING");
    await insertRegistration(closed, second, "PENDING");
    await insertRegistration(ended, third, "PENDING");
    await insertRegistration(cancelled, first, "PENDING");
    await insertRegistration(otherEvent, first, "PENDING");

    const result = await repository.dashboard(organizerId);

    expect(result.counts).toEqual({
      totalEvents: 6,
      openEvents: 2,
      totalRegistered: 12,
      pendingSelection: 4,
    });
    expect(result.recentEvents.map((event) => event.id)).toEqual([
      open,
      quotaFull,
      closed,
      ended,
      draft,
    ]);
    expect(result.recentEvents[0]?.pendingCount).toBe(2);
    expect(deriveDisplayStatus(result.recentEvents[1]!)).toBe("QUOTA_FULL");
    expect(deriveDisplayStatus(result.recentEvents[2]!)).toBe(
      "REGISTRATION_CLOSED",
    );
    expect(deriveDisplayStatus(result.recentEvents[3]!)).toBe("ENDED");
    expect(deriveDisplayStatus(result.recentEvents[4]!)).toBe("DRAFT");
  });

  it("organisasi tanpa acara mengembalikan nol dan daftar kosong", async () => {
    await cleanup();
    const organizerId = await createOrganizer("Himpunan Kosong");

    const result = await repository.dashboard(organizerId);

    expect(result).toEqual({
      counts: {
        totalEvents: 0,
        openEvents: 0,
        totalRegistered: 0,
        pendingSelection: 0,
      },
      recentEvents: [],
    });
  });
});
