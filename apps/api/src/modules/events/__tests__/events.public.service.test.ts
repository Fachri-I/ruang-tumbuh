import { PublicEventListQuerySchema } from "@ruang-tumbuh/shared";
import { describe, expect, it, vi } from "vitest";
import type { CatalogVersionService } from "../../../common/catalog/catalog-version.service.js";
import type { RedisClient } from "../../../common/redis/redis.types.js";
import type { StorageService } from "../../uploads/storage.service.js";
import type {
  PublicEventDetailRecord,
  PublicEventSummaryRecord,
} from "../events.repository.js";
import { EventsService } from "../events.service.js";

const DAY = 24 * 60 * 60 * 1000;
const EVENT_ID = "11111111-1111-4111-8111-111111111111";

const SUMMARY: PublicEventSummaryRecord = {
  id: EVENT_ID,
  organizerId: "22222222-2222-4222-8222-222222222222",
  organizerName: "HMJ Ekonomi Syariah",
  title: "Seminar Karier",
  category: "SEMINAR",
  posterKey: "posters/22222222-2222-4222-8222-222222222222/poster.jpg",
  location: "Aula Kampus 3",
  eventDate: new Date(Date.now() + 10 * DAY),
  registrationDeadline: new Date(Date.now() + 8 * DAY),
  maxQuota: 150,
  currentRegistered: 88,
  requiresSelection: false,
  status: "PUBLISHED",
  publishedAt: new Date("2026-10-20T02:20:00.000Z"),
};

const DETAIL: PublicEventDetailRecord = {
  ...SUMMARY,
  description: "Deskripsi **aman**.",
  dynamicFormSchema: [],
  cancellationReason: null,
};

function createHarness() {
  const events = {
    listPublic: vi.fn(async () => ({ records: [SUMMARY], totalItems: 27 })),
    findPublic: vi.fn(async () => DETAIL as PublicEventDetailRecord | null),
  };
  const storage = {
    publicUrl: (key: string) => `https://cdn.example/${key}`,
  };
  const catalog = { bump: vi.fn(async () => undefined) };
  const email = { enqueueEventCancelledBulk: vi.fn(async () => 0) };
  const redis = {
    get: vi.fn(async (_key: string): Promise<string | null> => null),
    setex: vi.fn(
      async (_key: string, _seconds: number, _value: string) => "OK" as const,
    ),
  };

  const service = new EventsService(
    events as unknown as ConstructorParameters<typeof EventsService>[0],
    storage as unknown as StorageService,
    catalog as unknown as CatalogVersionService,
    email as unknown as ConstructorParameters<typeof EventsService>[3],
    redis as unknown as RedisClient,
  );

  return { service, events, storage, catalog, redis };
}

describe("EventsService katalog publik (A-11/A-12)", () => {
  it("A-11 membaca versi, query DB, lalu menyimpan cache 15 detik", async () => {
    const { service, events, redis } = createHarness();
    redis.get.mockImplementation(async (key: string) =>
      key === "catalog:version" ? "3" : null,
    );

    const result = await service.listPublic(
      PublicEventListQuerySchema.parse({ page: "2", pageSize: "24" }),
    );

    expect(redis.get).toHaveBeenNthCalledWith(1, "catalog:version");
    expect(redis.get).toHaveBeenNthCalledWith(2, "catalog:v3:p2:s24");
    expect(events.listPublic).toHaveBeenCalledWith(24, 24);
    expect(result.meta).toEqual({
      page: 2,
      pageSize: 24,
      totalItems: 27,
      totalPages: 2,
    });
    expect(result.data[0]).toMatchObject({
      id: EVENT_ID,
      posterUrl:
        "https://cdn.example/posters/22222222-2222-4222-8222-222222222222/poster.jpg",
      displayStatus: "OPEN",
      organizer: {
        id: "22222222-2222-4222-8222-222222222222",
        name: "HMJ Ekonomi Syariah",
      },
    });
    expect(result.data[0]).not.toHaveProperty("organizerId");
    expect(result.data[0]).not.toHaveProperty("description");

    expect(redis.setex).toHaveBeenCalledWith(
      "catalog:v3:p2:s24",
      15,
      JSON.stringify(result),
    );
  });

  it("A-11 memakai cache bila versi dan kunci cocok", async () => {
    const { service, events, redis } = createHarness();
    const cached = {
      data: [],
      meta: { page: 1, pageSize: 12, totalItems: 0, totalPages: 0 },
    };
    redis.get.mockImplementation(async (key: string) => {
      if (key === "catalog:version") return "7";
      if (key === "catalog:v7:p1:s12") return JSON.stringify(cached);
      return null;
    });

    await expect(
      service.listPublic(PublicEventListQuerySchema.parse({})),
    ).resolves.toEqual(cached);
    expect(events.listPublic).not.toHaveBeenCalled();
    expect(redis.setex).not.toHaveBeenCalled();
  });

  it("A-11 memakai versi 0 bila penghitung belum ada", async () => {
    const { service, redis } = createHarness();

    await service.listPublic(PublicEventListQuerySchema.parse({}));

    expect(redis.get).toHaveBeenNthCalledWith(2, "catalog:v0:p1:s12");
  });

  it("A-11 tetap membaca DB saat Redis gagal", async () => {
    const { service, events, redis } = createHarness();
    redis.get.mockRejectedValue(new Error("redis down"));

    const result = await service.listPublic(
      PublicEventListQuerySchema.parse({}),
    );

    expect(events.listPublic).toHaveBeenCalledWith(12, 0);
    expect(result.data).toHaveLength(1);
    expect(redis.setex).not.toHaveBeenCalled();
  });

  it("A-11 mengabaikan kegagalan baca dan tulis cache", async () => {
    const { service, events, redis } = createHarness();
    redis.get.mockImplementation(async (key: string) => {
      if (key === "catalog:version") return "1";
      throw new Error("cache read failed");
    });
    redis.setex.mockRejectedValue(new Error("cache write failed"));

    const result = await service.listPublic(
      PublicEventListQuerySchema.parse({}),
    );

    expect(events.listPublic).toHaveBeenCalledTimes(1);
    expect(result.data).toHaveLength(1);
  });

  it("A-12 memetakan detail dan menolak acara yang tidak terlihat", async () => {
    const { service, events } = createHarness();

    const dto = await service.getPublic(EVENT_ID);
    expect(dto).toMatchObject({
      id: EVENT_ID,
      description: "Deskripsi **aman**.",
      dynamicFormSchema: [],
      publishedAt: "2026-10-20T02:20:00.000Z",
      displayStatus: "OPEN",
    });
    expect(dto).not.toHaveProperty("cancellationReason");
    expect(dto).not.toHaveProperty("organizerId");

    events.findPublic.mockResolvedValueOnce(null);
    await expect(service.getPublic(EVENT_ID)).rejects.toMatchObject({
      code: "NOT_FOUND",
      httpStatus: 404,
    });
  });

  it("A-12 menyertakan alasan pembatalan hanya untuk CANCELLED", async () => {
    const { service, events } = createHarness();
    events.findPublic.mockResolvedValueOnce({
      ...DETAIL,
      status: "CANCELLED",
      cancellationReason: "Pembicara berhalangan.",
    });

    const dto = await service.getPublic(EVENT_ID);

    expect(dto.displayStatus).toBe("CANCELLED");
    expect(dto.cancellationReason).toBe("Pembicara berhalangan.");
  });
});
