import { randomUUID } from "node:crypto";
import {
  createDb,
  eventRegistrations,
  events,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ReconcileQuotaJob } from "../reconcile-quota.job.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const integration = TEST_DATABASE_URL ? describe : describe.skip;
const EMAIL_PREFIX = "it-w3-10-quota-";

integration("reconcile-quota (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let job: ReconcileQuotaJob;
  let organizationId: string;
  const studentIds: string[] = [];
  const eventIds: string[] = [];

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 5);
    job = new ReconcileQuotaJob({ db: connection.db, pool: connection.pool });

    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HIMTI Uji Kuota",
        verificationStatus: "APPROVED",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: organizations.id });
    organizationId = organization!.id;
  });

  afterAll(async () => {
    if (eventIds.length > 0) {
      await connection.db
        .delete(eventRegistrations)
        .where(inArray(eventRegistrations.eventId, eventIds));
      await connection.db
        .delete(events)
        .where(inArray(events.id, eventIds));
    }
    if (studentIds.length > 0) {
      await connection.db
        .delete(students)
        .where(inArray(students.id, studentIds));
    }
    await connection.db
      .delete(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    await connection.pool.end();
  });

  async function createStudent(): Promise<string> {
    const [row] = await connection.db
      .insert(students)
      .values({
        email: `${EMAIL_PREFIX}student-${randomUUID()}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Mahasiswa Uji Kuota",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id });

    studentIds.push(row!.id);
    return row!.id;
  }

  async function createEvent(input: {
    currentRegistered: number;
    deletedAt?: Date | null;
  }): Promise<string> {
    const [row] = await connection.db
      .insert(events)
      .values({
        organizerId: organizationId,
        title: `Acara Uji Kuota ${randomUUID().slice(0, 8)}`,
        currentRegistered: input.currentRegistered,
        status: "DRAFT",
        deletedAt: input.deletedAt ?? null,
      })
      .returning({ id: events.id });

    eventIds.push(row!.id);
    return row!.id;
  }

  async function register(
    eventId: string,
    studentId: string,
    status: "REGISTERED" | "ATTENDED" | "PENDING",
  ): Promise<void> {
    await connection.db.insert(eventRegistrations).values({
      eventId,
      studentId,
      status,
    });
  }

  it("melaporkan selisih tanpa mengubah current_registered", async () => {
    const mismatchEvent = await createEvent({ currentRegistered: 3 });
    const matchEvent = await createEvent({ currentRegistered: 1 });
    const emptyEvent = await createEvent({ currentRegistered: 0 });
    const deletedEvent = await createEvent({
      currentRegistered: 5,
      deletedAt: new Date(),
    });

    await register(mismatchEvent, await createStudent(), "REGISTERED");
    await register(mismatchEvent, await createStudent(), "ATTENDED");
    await register(mismatchEvent, await createStudent(), "PENDING");

    await register(matchEvent, await createStudent(), "REGISTERED");

    const result = await job.run();

    const mismatch = result.mismatches.find(
      (row) => row.eventId === mismatchEvent,
    );
    expect(mismatch).toEqual({
      eventId: mismatchEvent,
      expected: 3,
      actual: 2,
    });
    expect(result.mismatches.some((row) => row.eventId === matchEvent)).toBe(
      false,
    );
    expect(result.mismatches.some((row) => row.eventId === emptyEvent)).toBe(
      false,
    );
    expect(result.mismatches.some((row) => row.eventId === deletedEvent)).toBe(
      false,
    );

    const stored = await connection.db
      .select({
        id: events.id,
        currentRegistered: events.currentRegistered,
      })
      .from(events)
      .where(inArray(events.id, [mismatchEvent, matchEvent, emptyEvent]));

    const byId = new Map(stored.map((row) => [row.id, row.currentRegistered]));
    expect(byId.get(mismatchEvent)).toBe(3);
    expect(byId.get(matchEvent)).toBe(1);
    expect(byId.get(emptyEvent)).toBe(0);
  });
});
