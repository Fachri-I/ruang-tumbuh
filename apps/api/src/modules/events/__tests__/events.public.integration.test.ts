import { randomUUID } from "node:crypto";
import {
  createDb,
  events,
  organizations,
  type NewEvent,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EventsRepository } from "../events.repository.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w3-03-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

integration("public events A-11/A-12 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: EventsRepository;
  let organizationId: string;

  async function cleanup(): Promise<void> {
    const rows = await connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    const ids = rows.map((row) => row.id);

    if (ids.length > 0) {
      await connection.db
        .delete(events)
        .where(inArray(events.organizerId, ids));
      await connection.db
        .delete(organizations)
        .where(inArray(organizations.id, ids));
    }
  }

  function eventValues(
    overrides: Partial<NewEvent> = {},
  ): Omit<NewEvent, "organizerId"> {
    return {
      title: "Seminar Karier",
      category: "SEMINAR",
      location: "Aula Kampus 3",
      description: "Deskripsi aman.",
      eventDate: new Date(Date.now() + 10 * DAY),
      registrationDeadline: new Date(Date.now() + 8 * DAY),
      maxQuota: 100,
      currentRegistered: 0,
      requiresSelection: false,
      dynamicFormSchema: [],
      status: "PUBLISHED",
      publishedAt: new Date(),
      ...overrides,
    };
  }

  async function insertEvent(overrides: Partial<NewEvent> = {}) {
    const [row] = await connection.db
      .insert(events)
      .values({ ...eventValues(overrides), organizerId: organizationId })
      .returning({ id: events.id });
    return row!.id;
  }

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL!);
    repository = new EventsRepository(connection);
    await cleanup();

    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HMJ Ekonomi Syariah",
        emailVerifiedAt: new Date(),
        verificationStatus: "APPROVED",
      })
      .returning({ id: organizations.id });
    organizationId = organization!.id;
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("A-11 hanya menampilkan PUBLISHED yang batasnya belum lewat, terbaru dulu", async () => {
    await cleanup();
    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HMJ Ekonomi Syariah",
        emailVerifiedAt: new Date(),
        verificationStatus: "APPROVED",
      })
      .returning({ id: organizations.id });
    organizationId = organization!.id;

    const baseline = (await repository.listPublic(1, 0)).totalItems;

    const older = await insertEvent({
      title: "Lebih Lama",
      publishedAt: new Date(Date.now() - 2 * HOUR),
    });
    const newer = await insertEvent({
      title: "Lebih Baru",
      publishedAt: new Date(Date.now() - 1 * HOUR),
    });
    const closed = await insertEvent({
      title: "Pendaftaran Ditutup",
      registrationDeadline: new Date(Date.now() - 1 * HOUR),
    });
    const draft = await insertEvent({
      title: "Draf",
      status: "DRAFT",
      publishedAt: null,
    });
    const cancelled = await insertEvent({
      title: "Dibatalkan",
      status: "CANCELLED",
      publishedAt: new Date(Date.now() - 3 * HOUR),
      cancellationReason: "Pembicara berhalangan.",
      cancelledAt: new Date(),
    });

    const page = await repository.listPublic(100, 0);
    const ids = page.records.map((record) => record.id);

    // Baseline membuat uji tetap sah saat database pengembangan berisi acara lain.
    expect(page.totalItems).toBe(baseline + 2);
    expect(ids).toContain(newer);
    expect(ids).toContain(older);
    expect(ids.indexOf(newer)).toBeLessThan(ids.indexOf(older));
    expect(ids).not.toContain(closed);
    expect(ids).not.toContain(draft);
    expect(ids).not.toContain(cancelled);

    const summary = page.records.find((record) => record.id === newer);
    expect(summary).toMatchObject({
      title: "Lebih Baru",
      organizerName: "HMJ Ekonomi Syariah",
      status: "PUBLISHED",
    });
    expect(summary).not.toHaveProperty("deletedAt");
  });

  it("A-11 memakai offset paginasi", async () => {
    const total = (await repository.listPublic(1, 0)).totalItems;
    const first = await repository.listPublic(1, 0);
    const second = await repository.listPublic(1, 1);

    expect(first.totalItems).toBe(total);
    expect(second.totalItems).toBe(total);
    expect(first.records).toHaveLength(1);
    expect(second.records).toHaveLength(1);
    expect(second.records[0]?.id).not.toBe(first.records[0]?.id);
  });

  it("A-12 menampilkan PUBLISHED dan CANCELLED, menolak DRAFT dan ID asing", async () => {
    const published = await insertEvent({ title: "Detail Publik" });
    const cancelled = await insertEvent({
      title: "Detail Batal",
      status: "CANCELLED",
      publishedAt: new Date(Date.now() - 4 * HOUR),
      cancellationReason: "Pembicara berhalangan.",
      cancelledAt: new Date(),
    });
    const draft = await insertEvent({
      title: "Detail Draf",
      status: "DRAFT",
      publishedAt: null,
    });

    const visible = await repository.findPublic(published);
    expect(visible).toMatchObject({
      title: "Detail Publik",
      description: "Deskripsi aman.",
      status: "PUBLISHED",
      organizerName: "HMJ Ekonomi Syariah",
    });
    expect(visible?.cancellationReason).toBeNull();

    const cancelledDetail = await repository.findPublic(cancelled);
    expect(cancelledDetail).toMatchObject({
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan.",
    });

    await expect(repository.findPublic(draft)).resolves.toBeNull();
    await expect(
      repository.findPublic("99999999-9999-4999-8999-999999999999"),
    ).resolves.toBeNull();
  });
});
