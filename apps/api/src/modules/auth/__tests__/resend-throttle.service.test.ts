import { describe, expect, it } from "vitest";
import {
  RESEND_COOLDOWN_SECONDS,
  RESEND_HOURLY_LIMIT,
  ResendThrottleService,
} from "../resend-throttle.service.js";
import type { RedisClient } from "../../../common/redis/redis.types.js";

interface Entry {
  value: string;
  expiresAt: number | null;
}

class FakeRedis implements RedisClient {
  readonly store = new Map<string, Entry>();
  failing = false;
  now = 1_000_000;

  private assertAvailable(): void {
    if (this.failing) {
      throw new Error("Redis tidak tersedia");
    }
  }

  private read(key: string): Entry | null {
    const entry = this.store.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt !== null && entry.expiresAt <= this.now) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }

  async get(key: string): Promise<string | null> {
    this.assertAvailable();
    return this.read(key)?.value ?? null;
  }

  async incr(key: string): Promise<number> {
    this.assertAvailable();
    const entry = this.read(key);
    const next = Number(entry?.value ?? 0) + 1;
    this.store.set(key, { value: String(next), expiresAt: entry?.expiresAt ?? null });
    return next;
  }

  async expire(key: string, seconds: number): Promise<number> {
    this.assertAvailable();
    const entry = this.read(key);
    if (!entry) {
      return 0;
    }
    entry.expiresAt = this.now + seconds * 1_000;
    return 1;
  }

  async ttl(key: string): Promise<number> {
    this.assertAvailable();
    const entry = this.read(key);
    if (!entry || entry.expiresAt === null) {
      return -1;
    }
    return Math.ceil((entry.expiresAt - this.now) / 1_000);
  }

  async del(...keys: string[]): Promise<number> {
    this.assertAvailable();
    let removed = 0;
    for (const key of keys) {
      if (this.store.delete(key)) {
        removed += 1;
      }
    }
    return removed;
  }

  async set(
    key: string,
    value: string,
    _token: "EX",
    seconds: number,
    _nx: "NX",
  ): Promise<"OK" | null> {
    this.assertAvailable();
    if (this.read(key)) {
      return null;
    }
    this.store.set(key, {
      value,
      expiresAt: this.now + seconds * 1_000,
    });
    return "OK";
  }

  async setex(): Promise<"OK"> {
    this.assertAvailable();
    return "OK";
  }
}

describe("ResendThrottleService", () => {
  it("mengizinkan permintaan pertama lalu menolak dalam 60 detik dengan Retry-After", async () => {
    const redis = new FakeRedis();
    const service = new ResendThrottleService(redis);

    await expect(
      service.assertAllowed("nabila@example.com"),
    ).resolves.toBeUndefined();

    redis.now += 15_000;
    await expect(service.assertAllowed("nabila@example.com")).rejects.toMatchObject(
      {
        code: "RATE_LIMITED",
        httpStatus: 429,
        retryAfter: RESEND_COOLDOWN_SECONDS - 15,
      },
    );
  });

  it("menghitung batas lima permintaan per jam", async () => {
    const redis = new FakeRedis();
    const service = new ResendThrottleService(redis);

    for (let index = 0; index < RESEND_HOURLY_LIMIT; index += 1) {
      await service.assertAllowed("nabila@example.com");
      redis.now += (RESEND_COOLDOWN_SECONDS + 1) * 1_000;
    }

    await expect(service.assertAllowed("nabila@example.com")).rejects.toMatchObject(
      {
        code: "RATE_LIMITED",
        httpStatus: 429,
      },
    );
  });

  it("tidak menyimpan email mentah di kunci Redis", async () => {
    const redis = new FakeRedis();
    const service = new ResendThrottleService(redis);

    await service.assertAllowed("nabila@example.com");

    expect([...redis.store.keys()].some((key) => key.includes("@"))).toBe(false);
  });

  it("gagal terbuka saat Redis tidak tersedia", async () => {
    const redis = new FakeRedis();
    redis.failing = true;
    const service = new ResendThrottleService(redis);

    await expect(
      service.assertAllowed("nabila@example.com"),
    ).resolves.toBeUndefined();
  });
});
