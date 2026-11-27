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
import type { CatalogVersionService } from "../../../common/catalog/catalog-version.service.js";
import {
  CancelEventRequestSchema,
  CreateEventRequestSchema,
  UpdateEventRequestSchema,
} from "@ruang-tumbuh/shared";
import type { StorageService } from "../../uploads/storage.service.js";
import { RegistrationsRepository } from "../../registrations/registrations.repository.js";
import { EventsRepository } from "../events.repository.js";
import { EventsService } from "../events.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w3-01-";
const STUDENT_PREFIX = "it-w3-01-s-";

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
  dynamicFormSchema?: NewEvent["dynamicFormSchema"];
  cancellationReason?: string | null;
}

integration("organizer events A-24 sampai A-28/A-30 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: EventsRepository;
  let registrations: RegistrationsRepository;
  let service: EventsService;
  let catalog: { bump: ReturnType<typeof vi.fn> };
  let email: { enqueueEventCancelledBulk: ReturnType<typeof vi.fn> };
  let storage: {
    assertPosterKey: ReturnType<typeof vi.fn>;
    publicUrl: (objectKey: string) => string;
  };

  async function cleanup(): Promise<void> {
    catalog.bump.mockClear();
    storage.assertPosterKey.mockClear();
    email.enqueueEventCancelledBulk.mockClear();

    const rows = await connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    const organizationIds = rows.map((row) => row.id);

    if (organizationIds.length > 0) {
      const eventRows = await connection.db
        .select({ id: events.id })
        .from(events)
        .where(inArray(events.organizerId, organizationIds));
      const eventIds = eventRows.map((row) => row.id);

      if (eventIds.length > 0) {
        await connection.db
          .delete(eventRegistrations)
          .where(inArray(eventRegistrations.eventId, eventIds));
        await connection.db.delete(events).where(inArray(events.id, eventIds));
      }

      await connection.db
        .delete(organizations)
        .where(inArray(organizations.id, organizationIds));
    }

    await connection.db
      .delete(students)
      .where(like(students.email, `${STUDENT_PREFIX}%`));
  }

  async function createOrganization(): Promise<AuthenticatedAccount> {
    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HIMTI UIN Walisongo",
        emailVerifiedAt: new Date(),
        verificationStatus: "APPROVED",
      })
      .returning({ id: organizations.id, email: organizations.email });

    return {
      id: organization!.id,
      accountType: "ORGANIZER",
      role: "ORGANIZER",
      email: organization!.email,
      displayName: "HIMTI UIN Walisongo",
      emailVerified: true,
      verificationStatus: "APPROVED",
      hasSubmission: true,
      passwordChangedAt: null,
    };
  }

  async function createStudent(): Promise<string> {
    const [student] = await connection.db
      .insert(students)
      .values({
        email: `${STUDENT_PREFIX}${randomUUID()}@student.walisongo.ac.id`,
        passwordHash: "argon2-hash",
        fullName: "Mahasiswa Uji",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id });

    return student!.id;
  }

  /**
   * Menyisipkan acara langsung agar status `PUBLISHED`/`CANCELLED` dan tanggal
   * relatif terhadap `now()` dapat diuji tanpa menunggu waktu berjalan.
   */
  async function createEvent(
    organizationId: string,
    options: TestEventOptions = {},
  ): Promise<string> {
    const now = Date.now();
    const status = options.status ?? "DRAFT";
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
        dynamicFormSchema: options.dynamicFormSchema ?? [],
        status,
        publishedAt: isDraft ? null : new Date(now),
        cancellationReason: options.cancellationReason ?? null,
        cancelledAt: status === "CANCELLED" ? new Date(now) : null,
      })
      .returning({ id: events.id });

    return created!.id;
  }

  async function register(
    eventId: string,
    studentId: string,
    status: "PENDING" | "REGISTERED" | "ATTENDED" | "REJECTED" | "CANCELLED" =
      "REGISTERED",
  ): Promise<string> {
    const [row] = await connection.db
      .insert(eventRegistrations)
      .values({
        eventId,
        studentId,
        status,
        ...(status === "REJECTED" ? { decidedAt: new Date() } : {}),
        ...(status === "CANCELLED" ? { cancelledAt: new Date() } : {}),
      })
      .returning({ id: eventRegistrations.id });

    return row!.id;
  }

  beforeAll(() => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    repository = new EventsRepository(connection);
    registrations = new RegistrationsRepository(connection);
    catalog = { bump: vi.fn(async () => undefined) };
    email = {
      enqueueEventCancelledBulk: vi.fn(
        async (_eventId: string, recipients: unknown[]) => recipients.length,
      ),
    };
    storage = {
      assertPosterKey: vi.fn(async () => undefined),
      publicUrl: (objectKey: string) => `https://cdn.example/${objectKey}`,
    };
    service = new EventsService(
      repository,
      storage as unknown as StorageService,
      catalog as unknown as CatalogVersionService,
      email as unknown as ConstructorParameters<typeof EventsService>[3],
      {
        get: vi.fn(async () => null),
        setex: vi.fn(async () => "OK" as const),
      } as unknown as ConstructorParameters<typeof EventsService>[4],
    );
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("A-25 membuat draf dengan organizer_id dari akun dan deskripsi tersanitasi", async () => {
    await cleanup();
    const account = await createOrganization();

    const created = await service.create(
      account,
      CreateEventRequestSchema.parse({
        title: "  Open Recruitment Panitia  ",
        description:
          "Halo <script>alert(1)</script>dunia [klik](javascript:alert(1))",
      }),
    );

    expect(created).toMatchObject({
      title: "Open Recruitment Panitia",
      status: "DRAFT",
      displayStatus: "DRAFT",
      category: null,
      location: null,
      posterUrl: null,
      currentRegistered: 0,
      pendingCount: 0,
      hasRegistrations: false,
      organizer: { id: account.id, name: "HIMTI UIN Walisongo" },
    });
    expect(created.description).toBe("Halo dunia [klik](#))");
    expect(created).not.toHaveProperty("organizerId");

    const [stored] = await connection.db
      .select({
        organizerId: events.organizerId,
        description: events.description,
        status: events.status,
      })
      .from(events)
      .where(eq(events.id, created.id));

    expect(stored).toMatchObject({
      organizerId: account.id,
      description: "Halo dunia [klik](#))",
      status: "DRAFT",
    });
  });

  it("A-26 menolak acara milik penyelenggara lain dengan 404", async () => {
    await cleanup();
    const owner = await createOrganization();
    const other = await createOrganization();
    const eventId = await createEvent(owner.id);

    await expect(service.get(other, eventId)).rejects.toMatchObject({
      code: "NOT_FOUND",
      httpStatus: 404,
    });
    await expect(
      service.update(
        other,
        eventId,
        UpdateEventRequestSchema.parse({ title: "Bajak" }),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service.remove(other, eventId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("A-24 memisahkan tab, hitungan, pendingCount, dan hasRegistrations", async () => {
    await cleanup();
    const account = await createOrganization();
    const other = await createOrganization();
    const now = Date.now();

    const draftId = await createEvent(account.id, { title: "Draf" });
    const openId = await createEvent(account.id, {
      title: "Dibuka",
      status: "PUBLISHED",
      currentRegistered: 2,
    });
    await createEvent(account.id, {
      title: "Ditutup",
      status: "PUBLISHED",
      registrationDeadline: new Date(now - 1 * DAY),
      eventDate: new Date(now + 5 * DAY),
    });
    await createEvent(account.id, {
      title: "Selesai",
      status: "PUBLISHED",
      registrationDeadline: new Date(now - 2 * DAY),
      eventDate: new Date(now - 1 * DAY),
    });
    await createEvent(account.id, {
      title: "Dibatalkan",
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan.",
    });
    await createEvent(other.id, {
      title: "Milik organisasi lain",
      status: "PUBLISHED",
    });

    const studentA = await createStudent();
    const studentB = await createStudent();
    await register(openId, studentA, "PENDING");
    await register(openId, studentB, "REGISTERED");

    const all = await service.list(account, {
      page: 1,
      pageSize: 20,
    });

    expect(all.meta).toMatchObject({
      page: 1,
      pageSize: 20,
      totalItems: 5,
      totalPages: 1,
      counts: {
        all: 5,
        draft: 1,
        open: 1,
        closed: 1,
        ended: 1,
        cancelled: 1,
      },
    });
    expect(all.data).toHaveLength(5);

    const openItem = all.data.find((item) => item.id === openId);
    expect(openItem).toMatchObject({
      title: "Dibuka",
      displayStatus: "OPEN",
      pendingCount: 1,
      currentRegistered: 2,
    });
    expect(openItem).not.toHaveProperty("hasRegistrations");
    expect(openItem!.posterUrl).toBeNull();

    const openTab = await service.list(account, {
      page: 1,
      pageSize: 20,
      tab: "open",
    });
    expect(openTab.meta.totalItems).toBe(1);
    expect(openTab.data.map((item) => item.id)).toEqual([openId]);

    const draftTab = await service.list(account, {
      page: 1,
      pageSize: 20,
      tab: "draft",
    });
    expect(draftTab.data.map((item) => item.id)).toEqual([draftId]);

    const detail = await service.get(account, openId);
    expect(detail).toMatchObject({
      pendingCount: 1,
      hasRegistrations: true,
      currentRegistered: 2,
      displayStatus: "OPEN",
    });
  });

  it("A-27 menolak perubahan field terkunci pada acara terbit", async () => {
    await cleanup();
    const account = await createOrganization();
    const eventId = await createEvent(account.id, {
      status: "PUBLISHED",
      currentRegistered: 5,
    });

    await expect(
      service.update(
        account,
        eventId,
        UpdateEventRequestSchema.parse({ requiresSelection: true }),
      ),
    ).rejects.toMatchObject({ code: "FIELD_LOCKED", httpStatus: 409 });

    await expect(
      service.update(
        account,
        eventId,
        UpdateEventRequestSchema.parse({ maxQuota: 3 }),
      ),
    ).rejects.toMatchObject({ code: "QUOTA_BELOW_REGISTERED" });

    await expect(
      service.update(
        account,
        eventId,
        UpdateEventRequestSchema.parse({ location: null }),
      ),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: expect.arrayContaining([
        expect.objectContaining({ field: "location", code: "EVENT_INCOMPLETE" }),
      ]),
    });

    const updated = await service.update(
      account,
      eventId,
      UpdateEventRequestSchema.parse({ maxQuota: 10, title: "Judul Baru" }),
    );
    expect(updated).toMatchObject({ title: "Judul Baru", maxQuota: 10 });
    expect(catalog.bump).toHaveBeenCalledTimes(1);
  });

  it("A-27 mengunci FORM_LOCKED hanya bila skema benar-benar berubah", async () => {
    await cleanup();
    const account = await createOrganization();
    const eventId = await createEvent(account.id, { status: "PUBLISHED" });
    const studentId = await createStudent();
    await register(eventId, studentId);

    await expect(
      service.update(
        account,
        eventId,
        UpdateEventRequestSchema.parse({
          dynamicFormSchema: [FORM_FIELD],
        }),
      ),
    ).rejects.toMatchObject({ code: "FORM_LOCKED", httpStatus: 409 });

    const unchanged = await service.update(
      account,
      eventId,
      UpdateEventRequestSchema.parse({ dynamicFormSchema: [] }),
    );
    expect(unchanged.dynamicFormSchema).toEqual([]);
  });

  it("A-27 mengunci acara CANCELLED dan PUBLISHED yang sudah selesai", async () => {
    await cleanup();
    const account = await createOrganization();
    const now = Date.now();

    const cancelledId = await createEvent(account.id, {
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan.",
    });
    const endedId = await createEvent(account.id, {
      status: "PUBLISHED",
      registrationDeadline: new Date(now - 2 * DAY),
      eventDate: new Date(now - 1 * DAY),
    });

    for (const eventId of [cancelledId, endedId]) {
      await expect(
        service.update(
          account,
          eventId,
          UpdateEventRequestSchema.parse({ title: "Judul Baru" }),
        ),
      ).rejects.toMatchObject({ code: "EVENT_NOT_EDITABLE", httpStatus: 409 });
    }

    const cancelled = await service.get(account, cancelledId);
    expect(cancelled.displayStatus).toBe("CANCELLED");
    expect(cancelled.cancellationReason).toBe("Pembicara berhalangan.");
  });

  it("A-27 pada draf boleh mengosongkan field opsional", async () => {
    await cleanup();
    const account = await createOrganization();
    const eventId = await createEvent(account.id, {
      title: "Draf",
    });

    const updated = await service.update(
      account,
      eventId,
      UpdateEventRequestSchema.parse({ location: null, maxQuota: null }),
    );

    expect(updated).toMatchObject({ location: null, maxQuota: null });
    expect(catalog.bump).not.toHaveBeenCalled();
  });

  it("A-28 menolak draf tidak lengkap dengan EVENT_INCOMPLETE per field", async () => {
    await cleanup();
    const account = await createOrganization();
    const eventId = await createEvent(account.id, {
      title: "Belum lengkap",
      maxQuota: null,
    });

    await expect(service.publish(account, eventId)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: expect.arrayContaining([
        expect.objectContaining({ field: "category", code: "EVENT_INCOMPLETE" }),
        expect.objectContaining({
          field: "registrationDeadline",
          code: "EVENT_INCOMPLETE",
        }),
        expect.objectContaining({ field: "maxQuota", code: "EVENT_INCOMPLETE" }),
      ]),
    });

    const [stored] = await connection.db
      .select({ status: events.status, publishedAt: events.publishedAt })
      .from(events)
      .where(eq(events.id, eventId));
    expect(stored).toMatchObject({ status: "DRAFT", publishedAt: null });
  });

  it("A-28 menerbitkan draf lengkap dan menaikkan versi katalog", async () => {
    await cleanup();
    const account = await createOrganization();
    const now = Date.now();
    const eventId = await createEvent(account.id, {
      title: "Siap terbit",
      eventDate: new Date(now + 10 * DAY),
      registrationDeadline: new Date(now + 8 * DAY),
      maxQuota: 50,
    });
    await connection.db
      .update(events)
      .set({
        category: "SEMINAR",
        location: "Aula Kampus 3",
        description: "Deskripsi aman.",
      })
      .where(eq(events.id, eventId));

    const published = await service.publish(account, eventId);

    expect(published.status).toBe("PUBLISHED");
    expect(published.displayStatus).toBe("OPEN");
    expect(published.publishedAt).not.toBeNull();
    expect(catalog.bump).toHaveBeenCalledTimes(1);

    await expect(service.publish(account, eventId)).rejects.toMatchObject({
      code: "EVENT_NOT_EDITABLE",
    });
  });

  it("A-30 menghapus lunak draf dan menyembunyikannya dari daftar", async () => {
    await cleanup();
    const account = await createOrganization();
    const draftId = await createEvent(account.id, { title: "Draf hapus" });
    const publishedId = await createEvent(account.id, {
      status: "PUBLISHED",
    });

    await service.remove(account, draftId);

    await expect(service.get(account, draftId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const [stored] = await connection.db
      .select({ deletedAt: events.deletedAt })
      .from(events)
      .where(eq(events.id, draftId));
    expect(stored!.deletedAt).not.toBeNull();

    const list = await service.list(account, { page: 1, pageSize: 20 });
    expect(list.data.map((item) => item.id)).toEqual([publishedId]);
    expect(list.meta.counts.all).toBe(1);

    await expect(service.remove(account, publishedId)).rejects.toMatchObject({
      code: "EVENT_NOT_DELETABLE",
      httpStatus: 409,
    });
    expect(catalog.bump).toHaveBeenCalledTimes(1);
  });

  it("A-24 menghitung tab memakai now() dan menghormati paginasi", async () => {
    await cleanup();
    const account = await createOrganization();

    const ids: string[] = [];
    for (let index = 0; index < 3; index++) {
      ids.push(await createEvent(account.id, { title: `Draf ${index}` }));
    }

    const page1 = await service.list(account, { page: 1, pageSize: 2 });
    const page2 = await service.list(account, { page: 2, pageSize: 2 });

    expect(page1.meta).toMatchObject({
      page: 1,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
    });
    expect(page1.data).toHaveLength(2);
    expect(page2.data).toHaveLength(1);
    expect(
      new Set([...page1.data, ...page2.data].map((item) => item.id)),
    ).toEqual(new Set(ids));
  });

  it("A-27 memverifikasi poster hanya bila field poster dikirim", async () => {
    await cleanup();
    const account = await createOrganization();
    const eventId = await createEvent(account.id, { title: "Draf" });
    storage.assertPosterKey.mockClear();

    await service.update(
      account,
      eventId,
      UpdateEventRequestSchema.parse({ title: "Judul Baru" }),
    );
    expect(storage.assertPosterKey).not.toHaveBeenCalled();

    await service.update(
      account,
      eventId,
      UpdateEventRequestSchema.parse({
        posterKey: `posters/${account.id}/poster.jpg`,
      }),
    );
    expect(storage.assertPosterKey).toHaveBeenCalledWith(
      account.id,
      `posters/${account.id}/poster.jpg`,
    );
  });

  it("A-29 membatalkan acara, mempertahankan pendaftaran, dan mengirim email ke PENDING/REGISTERED", async () => {
    await cleanup();
    const account = await createOrganization();
    const eventId = await createEvent(account.id, {
      status: "PUBLISHED",
      maxQuota: 100,
      currentRegistered: 3,
    });

    const registeredA = await register(eventId, await createStudent());
    const pending = await register(
      eventId,
      await createStudent(),
      "PENDING",
    );
    const registeredB = await register(eventId, await createStudent());
    await register(eventId, await createStudent(), "ATTENDED");
    await register(eventId, await createStudent(), "REJECTED");
    await register(eventId, await createStudent(), "CANCELLED");

    const result = await service.cancel(
      account,
      eventId,
      CancelEventRequestSchema.parse({
        reason: "  Pembicara berhalangan hadir.  ",
      }),
    );

    expect(result.event).toMatchObject({
      id: eventId,
      status: "CANCELLED",
      displayStatus: "CANCELLED",
      cancellationReason: "Pembicara berhalangan hadir.",
      currentRegistered: 3,
    });
    expect(result.notifiedCount).toBe(3);
    expect(catalog.bump).toHaveBeenCalledTimes(1);

    const [calledEventId, recipients] = email.enqueueEventCancelledBulk.mock
      .calls[0]! as [string, Array<{ registrationId: string }>];
    expect(calledEventId).toBe(eventId);
    expect(recipients.map((item) => item.registrationId).sort()).toEqual(
      [registeredA, pending, registeredB].sort(),
    );

    const [stored] = await connection.db
      .select({
        status: events.status,
        cancellationReason: events.cancellationReason,
        cancelledAt: events.cancelledAt,
        publishedAt: events.publishedAt,
        currentRegistered: events.currentRegistered,
      })
      .from(events)
      .where(eq(events.id, eventId));

    expect(stored).toMatchObject({
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan hadir.",
      currentRegistered: 3,
    });
    expect(stored!.cancelledAt).not.toBeNull();
    expect(stored!.publishedAt).not.toBeNull();

    const registrationRows = await connection.db
      .select({
        id: eventRegistrations.id,
        status: eventRegistrations.status,
      })
      .from(eventRegistrations)
      .where(eq(eventRegistrations.eventId, eventId));

    expect(
      registrationRows.filter((row) => row.status === "REGISTERED"),
    ).toHaveLength(2);
    expect(
      registrationRows.filter((row) => row.status === "PENDING"),
    ).toHaveLength(1);
    expect(
      registrationRows.filter((row) => row.status === "ATTENDED"),
    ).toHaveLength(1);
    expect(
      registrationRows.filter((row) => row.status === "REJECTED"),
    ).toHaveLength(1);
    expect(
      registrationRows.filter((row) => row.status === "CANCELLED"),
    ).toHaveLength(1);

    const detail = await service.getPublic(eventId);
    expect(detail).toMatchObject({
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan hadir.",
    });
  });

  it(
    "A-29 batal acara bersamaan dengan daftar tidak menyisakan pendaftaran pada acara CANCELLED",
    async () => {
      await cleanup();
      const account = await createOrganization();
      const studentId = await createStudent();
      const request = CancelEventRequestSchema.parse({
        reason: "Acara dibatalkan mendadak.",
      });

      // Beberapa putaran agar kedua urutan penguncian (`register` lebih dulu
      // atau `cancel` lebih dulu) benar-benar teruji. Keduanya mengunci baris
      // `events` lebih dulu sehingga terserialisasi, bukan deadlock.
      for (let round = 0; round < 5; round += 1) {
        const eventId = await createEvent(account.id, {
          status: "PUBLISHED",
          maxQuota: 5,
        });
        const now = new Date();

        const [cancelResult, registerResult] = await Promise.allSettled([
          service.cancel(account, eventId, request),
          registrations.register(studentId, eventId, undefined, now),
        ]);

        expect(cancelResult.status).toBe("fulfilled");

        const [stored] = await connection.db
          .select({
            status: events.status,
            cancelledAt: events.cancelledAt,
            currentRegistered: events.currentRegistered,
          })
          .from(events)
          .where(eq(events.id, eventId));

        expect(stored).toMatchObject({ status: "CANCELLED" });
        expect(stored!.cancelledAt).not.toBeNull();

        const registrationRows = await connection.db
          .select({
            id: eventRegistrations.id,
            status: eventRegistrations.status,
            registrationDate: eventRegistrations.registrationDate,
          })
          .from(eventRegistrations)
          .where(eq(eventRegistrations.eventId, eventId));

        if (registerResult.status === "rejected") {
          // `cancel` lebih dulu: pendaftaran wajib ditolak, tidak ada baris.
          expect(registerResult.reason).toMatchObject({
            code: "EVENT_CANCELLED",
            httpStatus: 409,
          });
          expect(registrationRows).toHaveLength(0);
        } else {
          // `register` lebih dulu: baris sudah commit sebelum pembatalan,
          // sehingga A-29 mempertahankannya (bukan pendaftaran baru).
          expect(registrationRows).toHaveLength(1);
          expect(registrationRows[0]!.status).toBe("REGISTERED");
          expect(
            registrationRows[0]!.registrationDate.getTime(),
          ).toBeLessThanOrEqual(stored!.cancelledAt!.getTime());
        }

        // Integritas pasca-uji (BACKEND 14): `current_registered` sama dengan
        // jumlah baris REGISTERED/ATTENDED.
        const activeCount = registrationRows.filter(
          (row) => row.status === "REGISTERED" || row.status === "ATTENDED",
        ).length;
        expect(stored!.currentRegistered).toBe(activeCount);
      }
    },
    30_000,
  );

  it("A-29 menolak DRAFT, CANCELLED, ENDED, dan acara milik penyelenggara lain", async () => {
    await cleanup();
    const account = await createOrganization();
    const other = await createOrganization();
    const now = Date.now();
    const request = CancelEventRequestSchema.parse({
      reason: "Acara dijadwalkan ulang.",
    });

    const draftId = await createEvent(account.id);
    const cancelledId = await createEvent(account.id, {
      status: "CANCELLED",
      cancellationReason: "Sudah dibatalkan.",
    });
    const endedId = await createEvent(account.id, {
      status: "PUBLISHED",
      registrationDeadline: new Date(now - 2 * DAY),
      eventDate: new Date(now - 1 * DAY),
    });
    const foreignId = await createEvent(other.id, { status: "PUBLISHED" });

    for (const eventId of [draftId, cancelledId, endedId]) {
      await expect(
        service.cancel(account, eventId, request),
      ).rejects.toMatchObject({
        code: "EVENT_NOT_EDITABLE",
        httpStatus: 409,
      });
    }

    await expect(
      service.cancel(account, foreignId, request),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

    expect(email.enqueueEventCancelledBulk).not.toHaveBeenCalled();
    expect(catalog.bump).not.toHaveBeenCalled();
  });

  it("A-29 tanpa pendaftar menghasilkan notifiedCount 0", async () => {
    await cleanup();
    const account = await createOrganization();
    const eventId = await createEvent(account.id, { status: "PUBLISHED" });

    const result = await service.cancel(
      account,
      eventId,
      CancelEventRequestSchema.parse({ reason: "Acara dijadwalkan ulang." }),
    );

    expect(result.notifiedCount).toBe(0);
    expect(email.enqueueEventCancelledBulk).toHaveBeenCalledWith(eventId, []);
  });

  it("A-29 pada pembatalan paralel hanya satu yang berhasil", async () => {
    await cleanup();
    const account = await createOrganization();
    const eventId = await createEvent(account.id, { status: "PUBLISHED" });
    const request = CancelEventRequestSchema.parse({
      reason: "Acara dijadwalkan ulang.",
    });

    const results = await Promise.allSettled([
      service.cancel(account, eventId, request),
      service.cancel(account, eventId, request),
    ]);

    expect(results.filter((item) => item.status === "fulfilled")).toHaveLength(
      1,
    );
    const rejected = results.find(
      (item): item is PromiseRejectedResult => item.status === "rejected",
    );
    expect(rejected?.reason).toMatchObject({
      code: "EVENT_NOT_EDITABLE",
      httpStatus: 409,
    });
    expect(email.enqueueEventCancelledBulk).toHaveBeenCalledTimes(1);
  });
});
