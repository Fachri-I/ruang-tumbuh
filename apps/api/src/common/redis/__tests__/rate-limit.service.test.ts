import { describe, expect, it } from "vitest";
import { RateLimitService } from "../rate-limit.service.js";
import type { RedisClient } from "../redis.types.js";

class FakeRedis implements RedisClient {
  readonly counters = new Map<string, number>();
  readonly expiresAt = new Map<string, number>();
  failing = false;
  now = 1_000_000;

  private guard(): void {
    if (this.failing) {
      throw new Error("Redis tidak tersedia");
    }
  }

  async get(): Promise<string | null> {
    this.guard();
    return null;
  }

  async incr(key: string): Promise<number> {
    this.guard();
    const next = (this.counters.get(key) ?? 0) + 1;
    this.counters.set(key, next);
    return next;
  }

  async expire(key: string, seconds: number): Promise<number> {
    this.guard();
    this.expiresAt.set(key, this.now + seconds * 1_000);
    return 1;
  }

  async ttl(key: string): Promise<number> {
    this.guard();
    const expiresAt = this.expiresAt.get(key);
    return expiresAt === undefined
      ? -1
      : Math.ceil((expiresAt - this.now) / 1_000);
  }

  async del(...keys: string[]): Promise<number> {
    this.guard();
    let removed = 0;
    for (const key of keys) {
      if (this.counters.delete(key)) {
        removed += 1;
      }
      this.expiresAt.delete(key);
    }
    return removed;
  }

  async set(): Promise<"OK" | null> {
    this.guard();
    return "OK";
  }

  async setex(): Promise<"OK"> {
    this.guard();
    return "OK";
  }
}

describe("RateLimitService", () => {
  it("mengizinkan sampai batas lalu menolak dengan Retry-After sisa jendela", async () => {
    const redis = new FakeRedis();
    const service = new RateLimitService(redis);

    for (let index = 0; index < 10; index += 1) {
      await expect(
        service.assertWithin("verify:ip:10.0.0.1", 10, 600),
      ).resolves.toBeUndefined();
    }

    redis.now += 120_000;
    await expect(
      service.assertWithin("verify:ip:10.0.0.1", 10, 600),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      httpStatus: 429,
      retryAfter: 480,
    });
  });

  it("memakai kunci terpisah per IP", async () => {
    const redis = new FakeRedis();
    const service = new RateLimitService(redis);

    for (let index = 0; index < 10; index += 1) {
      await service.assertWithin("verify:ip:10.0.0.1", 10, 600);
    }

    await expect(
      service.assertWithin("verify:ip:10.0.0.2", 10, 600),
    ).resolves.toBeUndefined();
  });

  it("gagal terbuka saat Redis tidak tersedia", async () => {
    const redis = new FakeRedis();
    redis.failing = true;
    const service = new RateLimitService(redis);

    await expect(
      service.assertWithin("verify:ip:10.0.0.1", 10, 600),
    ).resolves.toBeUndefined();
  });
});
