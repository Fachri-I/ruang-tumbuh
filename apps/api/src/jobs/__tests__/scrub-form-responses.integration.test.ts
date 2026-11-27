import { randomUUID } from "node:crypto";
import {
  createDb,
  eventRegistrations,
  events,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ScrubFormResponsesJob } from "../scrub-form-responses.job.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const integration = TEST_DATABASE_URL ? describe : describe.skip;
const EMAIL_PREFIX = "it-w3-11-scrub-";
const DAY_MS = 24 * 60 * 60 * 1000;

integration("scrub-form-responses (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let job: ScrubFormResponsesJob;

  const organizationIds: string[] = [];
  const studentIds: string[] = [];
  const eventIds: string[] = [];
  const registrationIds: string[] = [];
  const now = new Date();

  const daysAgo = (days: number): Date =>
    new Date(now.getTime() - days * DAY_MS);

  let oldEventId: string;
  let freshEventId: string;
  let noDateEventId: string;
  let oldRegisteredId: string;
  let oldPendingId: string;
  let oldEmptyId: string;
  let freshRegisteredId: string;
  let noDateRegisteredId: string;

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 5);
    job = new ScrubFormResponsesJob({
      db: connection.db,
      pool: connection.pool,
    });

    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HIMTI Uji Scrub",
        verificationStatus: "APPROVED",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: organizations.id });
    organizationIds.push(organization!.id);

    oldEventId = await createEvent({
      organizerId: organization!.id,
      eventDate: daysAgo(366),
    });
    freshEventId = await createEvent({
      organizerId: organization!.id,
      eventDate: daysAgo(364),
    });
    noDateEventId = await createEvent({
      organizerId: organization!.id,
      eventDate: null,
    });

    oldRegisteredId = await createRegistration({
      eventId: oldEventId,
      status: "REGISTERED",
      responses: { alasan: "ingin hadir", ukuran: "L" },
    });
    oldPendingId = await createRegistration({
      eventId: oldEventId,
      status: "PENDING",
      responses: { catatan: "menunggu seleksi" },
    });
    oldEmptyId = await createRegistration({
      eventId: oldEventId,
      status: "REGISTERED",
      responses: {},
    });
    freshRegisteredId = await createRegistration({
      eventId: freshEventId,
      status: "REGISTERED",
      responses: { alasan: "belum setahun" },
    });
    noDateRegisteredId = await createRegistration({
      eventId: noDateEventId,
      status: "ATTENDED",
      responses: { catatan: "tanpa tanggal acara" },
    });
  });

  afterAll(async () => {
    if (registrationIds.length > 0) {
      await connection.db
        .delete(eventRegistrations)
        .where(inArray(eventRegistrations.id, registrationIds));
    }
    if (eventIds.length > 0) {
      await connection.db.delete(events).where(inArray(events.id, eventIds));
    }
    if (studentIds.length > 0) {
      await connection.db
        .delete(students)
        .where(inArray(students.id, studentIds));
    }
    if (organizationIds.length > 0) {
      await connection.db
        .delete(organizations)
        .where(inArray(organizations.id, organizationIds));
    }
    await connection.pool.end();
  });

  async function createEvent(input: {
    organizerId: string;
    eventDate: Date | null;
  }): Promise<string> {
    const [row] = await connection.db
      .insert(events)
      .values({
        organizerId: input.organizerId,
        title: `Acara Uji Scrub ${randomUUID().slice(0, 8)}`,
        status: "DRAFT",
        eventDate: input.eventDate,
      })
      .returning({ id: events.id });

    eventIds.push(row!.id);
    return row!.id;
  }

  async function createStudent(): Promise<string> {
    const [row] = await connection.db
      .insert(students)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Mahasiswa Uji Scrub",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id });

    studentIds.push(row!.id);
    return row!.id;
  }

  async function createRegistration(input: {
    eventId: string;
    status: "REGISTERED" | "PENDING" | "ATTENDED";
    responses: Record<string, unknown>;
  }): Promise<string> {
    const [row] = await connection.db
      .insert(eventRegistrations)
      .values({
        eventId: input.eventId,
        studentId: await createStudent(),
        status: input.status,
        dynamicFormResponses: input.responses,
      })
      .returning({ id: eventRegistrations.id });

    registrationIds.push(row!.id);
    return row!.id;
  }

  async function registrationById(id: string): Promise<{
    dynamicFormResponses: Record<string, unknown>;
    status: string;
    registrationDate: Date;
  }> {
    const [row] = await connection.db
      .select({
        dynamicFormResponses: eventRegistrations.dynamicFormResponses,
        status: eventRegistrations.status,
        registrationDate: eventRegistrations.registrationDate,
      })
      .from(eventRegistrations)
      .where(eq(eventRegistrations.id, id));

    return row!;
  }

  it("mengosongkan jawaban form acara > 365 hari tanpa mengubah status dan baris", async () => {
    const before = await registrationById(oldRegisteredId);

    const result = await job.run(now);

    expect(result.scrubbed).toBeGreaterThanOrEqual(2);

    const scrubbedRegistered = await registrationById(oldRegisteredId);
    const scrubbedPending = await registrationById(oldPendingId);

    expect(scrubbedRegistered.dynamicFormResponses).toEqual({});
    expect(scrubbedPending.dynamicFormResponses).toEqual({});
    expect(scrubbedRegistered.status).toBe("REGISTERED");
    expect(scrubbedPending.status).toBe("PENDING");
    expect(scrubbedRegistered.registrationDate.getTime()).toBe(
      before.registrationDate.getTime(),
    );

    // Sudah kosong: tidak dihitung dan tetap `{}`.
    const untouchedEmpty = await registrationById(oldEmptyId);
    expect(untouchedEmpty.dynamicFormResponses).toEqual({});

    // Belum setahun atau tanpa `event_date`: jawaban dipertahankan.
    const fresh = await registrationById(freshRegisteredId);
    const noDate = await registrationById(noDateRegisteredId);
    expect(fresh.dynamicFormResponses).toEqual({ alasan: "belum setahun" });
    expect(noDate.dynamicFormResponses).toEqual({
      catatan: "tanpa tanggal acara",
    });
    expect(noDate.status).toBe("ATTENDED");

    // Baris tidak dihapus.
    const rows = await connection.db
      .select({ id: eventRegistrations.id })
      .from(eventRegistrations)
      .where(inArray(eventRegistrations.id, registrationIds));
    expect(rows).toHaveLength(registrationIds.length);
  });

  it("idempoten: menjalankan ulang tidak mengosongkan apa pun lagi", async () => {
    const result = await job.run(now);

    expect(result.scrubbed).toBe(0);
    expect(
      (await registrationById(oldRegisteredId)).dynamicFormResponses,
    ).toEqual({});
    expect(
      (await registrationById(freshRegisteredId)).dynamicFormResponses,
    ).toEqual({ alasan: "belum setahun" });
  });
});
