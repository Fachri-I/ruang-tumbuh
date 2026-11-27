import {
  CancelEventRequestSchema,
  CreateEventRequestSchema,
  OrganizerEventListQuerySchema,
  UpdateEventRequestSchema,
} from "@ruang-tumbuh/shared";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { CatalogVersionService } from "../../../common/catalog/catalog-version.service.js";
import type { StorageService } from "../../uploads/storage.service.js";
import type {
  OrganizerEventCounts,
  OrganizerEventRecord,
} from "../events.repository.js";
import { EventsService } from "../events.service.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "22222222-2222-4222-8222-222222222222",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "himti@walisongo.ac.id",
  displayName: "HIMTI UIN Walisongo",
  emailVerified: true,
  verificationStatus: "APPROVED",
  hasSubmission: true,
  passwordChangedAt: null,
};

const DAY = 24 * 60 * 60 * 1000;

const RECORD: OrganizerEventRecord = {
  id: "11111111-1111-4111-8111-111111111111",
  organizerId: ACCOUNT.id,
  organizerName: "HIMTI UIN Walisongo",
  title: "Seminar Karier",
  category: "SEMINAR",
  location: "Aula Kampus 3",
  description: "Deskripsi aman.",
  posterKey: null,
  eventDate: new Date(Date.now() + 10 * DAY),
  registrationDeadline: new Date(Date.now() + 8 * DAY),
  maxQuota: 100,
  currentRegistered: 0,
  requiresSelection: false,
  dynamicFormSchema: [],
  status: "DRAFT",
  publishedAt: null,
  cancellationReason: null,
  cancelledAt: null,
  createdAt: new Date("2026-10-20T02:20:00.000Z"),
  updatedAt: new Date("2026-10-27T05:12:00.000Z"),
  pendingCount: 0,
  hasRegistrations: false,
};

const COUNTS: OrganizerEventCounts = {
  all: 6,
  draft: 1,
  open: 3,
  closed: 0,
  ended: 1,
  cancelled: 1,
};

function createHarness() {
  const events = {
    list: vi.fn(async () => [RECORD]),
    counts: vi.fn(async () => COUNTS),
    findOwned: vi.fn(async () => RECORD as OrganizerEventRecord | null),
    create: vi.fn(async (_organizationId: string, values: object) => ({
      ...RECORD,
      ...values,
    })),
    update: vi.fn(async () => ({ event: RECORD, catalogChanged: true })),
    publish: vi.fn(async () => ({ ...RECORD, status: "PUBLISHED" as const })),
    cancel: vi.fn(async () => ({
      event: {
        ...RECORD,
        status: "CANCELLED" as const,
        cancellationReason: "Pembicara berhalangan hadir.",
        cancelledAt: new Date(),
      },
      recipients: [
        {
          registrationId: "33333333-3333-4333-8333-333333333333",
          studentId: "44444444-4444-4444-8444-444444444444",
        },
      ],
    })),
    remove: vi.fn(async () => undefined),
  };
  const storage = {
    assertPosterKey: vi.fn(async () => undefined),
    publicUrl: (key: string) => `https://cdn.example/${key}`,
  };
  const catalog = { bump: vi.fn(async () => undefined) };
  const email = {
    enqueueEventCancelledBulk: vi.fn(async () => 1),
  };
  const redis = {
    get: vi.fn(async () => null as string | null),
    setex: vi.fn(async () => "OK" as const),
  };

  const service = new EventsService(
    events as unknown as ConstructorParameters<typeof EventsService>[0],
    storage as unknown as StorageService,
    catalog as unknown as CatalogVersionService,
    email as unknown as ConstructorParameters<typeof EventsService>[3],
    redis as unknown as ConstructorParameters<typeof EventsService>[4],
  );

  return { service, events, storage, catalog, email, redis };
}

describe("EventsService", () => {
  it("A-24 memakai paginasi, filter tab, dan hitungan tab", async () => {
    const { service, events } = createHarness();
    const query = OrganizerEventListQuerySchema.parse({
      tab: "open",
      page: "2",
      pageSize: "10",
    });

    const result = await service.list(ACCOUNT, query);

    expect(events.list).toHaveBeenCalledWith(ACCOUNT.id, "open", 10, 10);
    expect(events.counts).toHaveBeenCalledWith(ACCOUNT.id);
    expect(result.meta).toMatchObject({
      page: 2,
      pageSize: 10,
      totalItems: COUNTS.open,
      totalPages: 1,
      counts: COUNTS,
    });
    expect(result.data).toHaveLength(1);
  });

  it("A-24 tanpa tab memakai total semua acara", async () => {
    const { service } = createHarness();

    const result = await service.list(
      ACCOUNT,
      OrganizerEventListQuerySchema.parse({}),
    );

    expect(result.meta.totalItems).toBe(COUNTS.all);
    expect(result.meta.pageSize).toBe(20);
  });

  it("A-25 menyaring deskripsi dan memverifikasi poster", async () => {
    const { service, events, storage } = createHarness();
    const input = CreateEventRequestSchema.parse({
      title: "Open Recruitment",
      posterKey: `posters/${ACCOUNT.id}/poster.jpg`,
      description: "Halo <script>alert(1)</script>dunia",
    });

    await service.create(ACCOUNT, input);

    expect(storage.assertPosterKey).toHaveBeenCalledWith(
      ACCOUNT.id,
      `posters/${ACCOUNT.id}/poster.jpg`,
    );
    expect(events.create).toHaveBeenCalledWith(
      ACCOUNT.id,
      expect.objectContaining({
        title: "Open Recruitment",
        description: "Halo dunia",
        status: "DRAFT",
        requiresSelection: false,
        dynamicFormSchema: [],
      }),
    );
    expect(events.create.mock.calls[0]?.[1]).not.toHaveProperty("organizerId");
  });

  it("A-27 menyaring deskripsi, memverifikasi poster, dan menaikkan versi", async () => {
    const { service, events, storage, catalog } = createHarness();
    const patch = UpdateEventRequestSchema.parse({
      description: "[klik](javascript:alert(1))",
      posterKey: `posters/${ACCOUNT.id}/baru.png`,
    });

    await service.update(ACCOUNT, RECORD.id, patch);

    expect(storage.assertPosterKey).toHaveBeenCalledWith(
      ACCOUNT.id,
      `posters/${ACCOUNT.id}/baru.png`,
    );
    expect(events.update).toHaveBeenCalledWith(
      ACCOUNT.id,
      RECORD.id,
      expect.objectContaining({ description: "[klik](#))" }),
      expect.any(Date),
    );
    expect(catalog.bump).toHaveBeenCalledTimes(1);
  });

  it("A-27 tidak menaikkan versi untuk draf", async () => {
    const { service, events, catalog } = createHarness();
    events.update.mockResolvedValueOnce({
      event: RECORD,
      catalogChanged: false,
    });

    await service.update(
      ACCOUNT,
      RECORD.id,
      UpdateEventRequestSchema.parse({ title: "Judul baru" }),
    );

    expect(catalog.bump).not.toHaveBeenCalled();
  });

  it("A-27 tidak memverifikasi poster bila field tidak dikirim", async () => {
    const { service, storage } = createHarness();

    await service.update(
      ACCOUNT,
      RECORD.id,
      UpdateEventRequestSchema.parse({ title: "Judul baru" }),
    );

    expect(storage.assertPosterKey).not.toHaveBeenCalled();
  });

  it("A-26 mengembalikan 404 untuk acara yang tidak ditemukan", async () => {
    const { service, events } = createHarness();
    events.findOwned.mockResolvedValueOnce(null);

    await expect(service.get(ACCOUNT, RECORD.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
      httpStatus: 404,
    });
  });

  it("A-28 dan A-30 menaikkan versi cache katalog", async () => {
    const { service, catalog } = createHarness();

    await service.publish(ACCOUNT, RECORD.id);
    await service.remove(ACCOUNT, RECORD.id);

    expect(catalog.bump).toHaveBeenCalledTimes(2);
  });

  it("A-29 membatalkan acara, mengantrekan email, dan mengembalikan notifiedCount", async () => {
    const { service, events, catalog, email } = createHarness();

    const result = await service.cancel(
      ACCOUNT,
      RECORD.id,
      CancelEventRequestSchema.parse({
        reason: "  Pembicara berhalangan hadir.  ",
      }),
    );

    expect(events.cancel).toHaveBeenCalledWith(
      ACCOUNT.id,
      RECORD.id,
      "Pembicara berhalangan hadir.",
      expect.any(Date),
    );
    expect(catalog.bump).toHaveBeenCalledTimes(1);
    expect(email.enqueueEventCancelledBulk).toHaveBeenCalledWith(RECORD.id, [
      expect.objectContaining({
        registrationId: "33333333-3333-4333-8333-333333333333",
      }),
    ]);
    expect(result.event.status).toBe("CANCELLED");
    expect(result.event.cancellationReason).toBe(
      "Pembicara berhalangan hadir.",
    );
    expect(result.notifiedCount).toBe(1);
  });

  it("A-29 tetap berhasil saat antrean email gagal (notifiedCount 0)", async () => {
    const { service, email } = createHarness();
    email.enqueueEventCancelledBulk.mockResolvedValueOnce(0);

    const result = await service.cancel(
      ACCOUNT,
      RECORD.id,
      CancelEventRequestSchema.parse({ reason: "Acara dijadwalkan ulang." }),
    );

    expect(result.notifiedCount).toBe(0);
    expect(result.event.status).toBe("CANCELLED");
  });
});
