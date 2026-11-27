import { HttpStatus } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import type { RedisClient } from "../../../common/redis/redis.types.js";
import {
  LOGIN_EMAIL_FAILURE_LIMIT,
  LOGIN_FAILURE_WINDOW_SECONDS,
  LOGIN_IP_FAILURE_LIMIT,
  LoginThrottleService,
} from "../login-throttle.service.js";

class FakeRedis implements RedisClient {
  readonly values = new Map<string, number>();
  readonly ttls = new Map<string, number>();
  failing = false;

  private guard(): void {
    if (this.failing) {
      throw new Error("Redis tidak tersedia");
    }
  }

  async get(key: string): Promise<string | null> {
    this.guard();
    const value = this.values.get(key);
    return value === undefined ? null : String(value);
  }

  async incr(key: string): Promise<number> {
    this.guard();
    const next = (this.values.get(key) ?? 0) + 1;
    this.values.set(key, next);
    return next;
  }

  async expire(key: string, seconds: number): Promise<number> {
    this.guard();
    this.ttls.set(key, seconds);
    return 1;
  }

  async ttl(key: string): Promise<number> {
    this.guard();
    return this.ttls.get(key) ?? -1;
  }

  async del(...keys: string[]): Promise<number> {
    this.guard();
    let removed = 0;
    for (const key of keys) {
      if (this.values.delete(key)) {
        removed += 1;
      }
      this.ttls.delete(key);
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
    this.guard();
    if (this.values.has(key)) {
      return null;
    }
    this.values.set(key, Number(value));
    this.ttls.set(key, seconds);
    return "OK";
  }

  async setex(): Promise<"OK"> {
    this.guard();
    return "OK";
  }
}

async function catchError(action: () => Promise<unknown>): Promise<unknown> {
  try {
    await action();
  } catch (error) {
    return error;
  }

  throw new Error("Seharusnya melempar galat");
}

describe("LoginThrottleService", () => {
  it("mengizinkan percobaan saat belum ada kegagalan", async () => {
    const redis = new FakeRedis();
    const throttle = new LoginThrottleService(redis);

    await expect(
      throttle.assertNotLocked("nabila@example.com", "10.0.0.1"),
    ).resolves.toBeUndefined();
  });

  it(`mengunci email setelah ${LOGIN_EMAIL_FAILURE_LIMIT} kegagalan dengan 429 dan Retry-After`, async () => {
    const redis = new FakeRedis();
    const throttle = new LoginThrottleService(redis);

    for (let attempt = 0; attempt < LOGIN_EMAIL_FAILURE_LIMIT; attempt++) {
      await throttle.recordFailure("nabila@example.com", `10.0.0.${attempt}`);
    }

    const error = await catchError(() =>
      throttle.assertNotLocked("NABILA@example.com", "10.0.0.9"),
    );

    expect(error).toMatchObject({
      code: "RATE_LIMITED",
      httpStatus: HttpStatus.TOO_MANY_REQUESTS,
      message: "Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit.",
      retryAfter: LOGIN_FAILURE_WINDOW_SECONDS,
    });
  });

  it("menyimpan hash email, bukan alamat mentah, di Redis", async () => {
    const redis = new FakeRedis();
    const throttle = new LoginThrottleService(redis);

    await throttle.recordFailure("nabila@example.com", "10.0.0.1");

    const keys = [...redis.values.keys()];
    expect(keys.some((key) => key.startsWith("login:fail:email:"))).toBe(true);
    expect(keys.some((key) => key.includes("nabila@example.com"))).toBe(false);
  });

  it("mengunci per IP setelah 20 kegagalan lintas email", async () => {
    const redis = new FakeRedis();
    const throttle = new LoginThrottleService(redis);

    for (let attempt = 0; attempt < LOGIN_IP_FAILURE_LIMIT; attempt++) {
      await throttle.recordFailure(
        `mahasiswa${attempt}@example.com`,
        "10.0.0.7",
      );
    }

    const error = await catchError(() =>
      throttle.assertNotLocked("email.baru@example.com", "10.0.0.7"),
    );

    expect(error).toMatchObject({
      code: "RATE_LIMITED",
      httpStatus: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it("tidak mengunci email lain saat satu email terkena batas", async () => {
    const redis = new FakeRedis();
    const throttle = new LoginThrottleService(redis);

    for (let attempt = 0; attempt < LOGIN_EMAIL_FAILURE_LIMIT; attempt++) {
      await throttle.recordFailure("nabila@example.com", "10.0.0.1");
    }

    await expect(
      throttle.assertNotLocked("orang.lain@example.com", "10.0.0.2"),
    ).resolves.toBeUndefined();
  });

  it("reset menghapus penghitung kegagalan email setelah login sukses", async () => {
    const redis = new FakeRedis();
    const throttle = new LoginThrottleService(redis);

    for (let attempt = 0; attempt < LOGIN_EMAIL_FAILURE_LIMIT - 1; attempt++) {
      await throttle.recordFailure("nabila@example.com", "10.0.0.1");
    }
    await throttle.reset("nabila@example.com");

    await expect(
      throttle.assertNotLocked("nabila@example.com", "10.0.0.1"),
    ).resolves.toBeUndefined();
  });

  it("Redis mati: 503 SERVICE_UNAVAILABLE (gagal tertutup)", async () => {
    const redis = new FakeRedis();
    redis.failing = true;
    const throttle = new LoginThrottleService(redis);

    await expect(
      throttle.assertNotLocked("nabila@example.com", "10.0.0.1"),
    ).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
    });

    await expect(
      throttle.recordFailure("nabila@example.com", "10.0.0.1"),
    ).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });
});
