import { describe, expect, it, vi } from "vitest";
import type { RedisClient } from "../../../common/redis/redis.types.js";
import type {
  AdminAnalyticsRepository,
  AnalyticsSnapshot,
} from "../admin-analytics.repository.js";
import { AdminAnalyticsService } from "../admin-analytics.service.js";
import type { DailySignupsDto } from "../admin-analytics.presenter.js";

const SNAPSHOT: AnalyticsSnapshot = {
  daily: [{ date: "2026-10-28", students: 4, organizers: 2 }],
  totalStudents: 40,
  pendingVerifications: 3,
};

const NOW = new Date("2026-10-28T17:30:00.000Z");

function createService(options: { cached?: string | null } = {}) {
  const analytics = {
    snapshot: vi.fn(async () => SNAPSHOT),
  } as unknown as AdminAnalyticsRepository;
  const redis = {
    get: vi.fn(async () => options.cached ?? null),
    setex: vi.fn(async () => "OK"),
  } as unknown as RedisClient;

  return {
    service: new AdminAnalyticsService(analytics, redis),
    analytics,
    redis,
  };
}

describe("AdminAnalyticsService", () => {
  it("A-42 mengambil snapshot hari WIB dan menyimpan cache 60 detik", async () => {
    const { service, analytics, redis } = createService();

    const result = await service.dailySignups({ days: 7 }, NOW);

    // Dipanggil 2x: periode saat ini + periode sebelumnya
    expect(analytics.snapshot).toHaveBeenCalledTimes(2);
    expect(analytics.snapshot).toHaveBeenNthCalledWith(1, "2026-10-23", "2026-10-29");
    expect(analytics.snapshot).toHaveBeenNthCalledWith(2, "2026-10-16", "2026-10-22");
    expect(redis.setex).toHaveBeenCalledWith(
      "analytics:daily-signups:v1:d7:2026-10-29",
      60,
      JSON.stringify(result),
    );
    expect(result.range).toEqual({
      from: "2026-10-23",
      to: "2026-10-29",
      timezone: "Asia/Jakarta",
    });
    expect(result.series).toHaveLength(7);
    // Memiliki previousTotals untuk perhitungan trend
    expect(result.previousTotals).toBeDefined();
    expect(result.previousTotals?.newStudents).toBeDefined();
    expect(result.previousTotals?.newOrganizers).toBeDefined();
  });

  it("mengembalikan cache tanpa menyentuh database", async () => {
    const cached: DailySignupsDto = {
      range: { from: "2026-10-22", to: "2026-10-28", timezone: "Asia/Jakarta" },
      series: [{ date: "2026-10-28", students: 1, organizers: 0 }],
      totals: {
        newStudents: 1,
        newOrganizers: 0,
        totalStudents: 1,
        pendingVerifications: 0,
      },
    };
    const { service, analytics, redis } = createService({
      cached: JSON.stringify(cached),
    });

    await expect(service.dailySignups({ days: 7 }, NOW)).resolves.toEqual(
      cached,
    );

    expect(redis.get).toHaveBeenCalledWith(
      "analytics:daily-signups:v1:d7:2026-10-29",
    );
    expect(analytics.snapshot).not.toHaveBeenCalled();
    expect(redis.setex).not.toHaveBeenCalled();
  });

  it("melewati cache saat Redis gagal dibaca (fail-open)", async () => {
    const { service, analytics, redis } = createService();
    vi.mocked(redis.get).mockRejectedValueOnce(new Error("redis down"));

    const result = await service.dailySignups({ days: 30 }, NOW);

    // Dipanggil 2x: periode saat ini + periode sebelumnya
    expect(analytics.snapshot).toHaveBeenCalledTimes(2);
    expect(result.totals.totalStudents).toBe(40);
    expect(result.previousTotals).toBeDefined();
  });

  it("tetap membalas hasil saat cache gagal ditulis", async () => {
    const { service, redis } = createService();
    vi.mocked(redis.setex).mockRejectedValueOnce(new Error("redis down"));

    const result = await service.dailySignups({ days: 30 }, NOW);

    expect(result.series).toHaveLength(30);
    expect(result.previousTotals).toBeDefined();
  });

  it("memperlakukan cache rusak sebagai cache miss", async () => {
    const { service, analytics } = createService({ cached: "bukan-json" });

    await service.dailySignups({ days: 7 }, NOW);

    // Dipanggil 2x: periode saat ini + periode sebelumnya
    expect(analytics.snapshot).toHaveBeenCalledTimes(2);
  });
});
