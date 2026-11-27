import { describe, expect, it, vi } from "vitest";
import type { RedisClient } from "../../redis/redis.types.js";
import {
  CATALOG_VERSION_KEY,
  CatalogVersionService,
} from "../catalog-version.service.js";

function createRedis(incr: () => Promise<number>): RedisClient {
  return {
    get: vi.fn(async () => null),
    incr: vi.fn(incr),
    expire: vi.fn(async () => 1),
    ttl: vi.fn(async () => -1),
    del: vi.fn(async () => 0),
    set: vi.fn(async () => "OK" as const),
    setex: vi.fn(async () => "OK" as const),
  };
}

describe("CatalogVersionService", () => {
  it("menaikkan penghitung catalog:version", async () => {
    const redis = createRedis(async () => 7);
    const service = new CatalogVersionService(redis);

    await service.bump();

    expect(redis.incr).toHaveBeenCalledWith(CATALOG_VERSION_KEY);
    expect(CATALOG_VERSION_KEY).toBe("catalog:version");
  });

  it("tidak menggagalkan permintaan saat Redis gagal", async () => {
    const redis = createRedis(async () => {
      throw new Error("redis down");
    });
    const service = new CatalogVersionService(redis);

    await expect(service.bump()).resolves.toBeUndefined();
    expect(redis.incr).toHaveBeenCalledTimes(1);
  });
});
