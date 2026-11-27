import { HttpStatus } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import type { RedisClient } from "../../../common/redis/redis.types.js";
import {
  ADMIN_LOGIN_EMAIL_FAILURE_LIMIT,
  ADMIN_LOGIN_FAILURE_WINDOW_SECONDS,
  ADMIN_LOGIN_IP_FAILURE_LIMIT,
  AdminLoginThrottleService,
} from "../admin-login-throttle.service.js";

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

describe("AdminLoginThrottleService", () => {
  it(`mengunci email admin setelah ${ADMIN_LOGIN_EMAIL_FAILURE_LIMIT} kegagalan dengan 429 dan Retry-After 15 menit`, async () => {
    const redis = new FakeRedis();
    const throttle = new AdminLoginThrottleService(redis);

    for (let attempt = 0; attempt < ADMIN_LOGIN_EMAIL_FAILURE_LIMIT; attempt++) {
      await throttle.recordFailure("admin@ruangtumbuh.id", `10.0.0.${attempt}`);
    }

    const error = await catchError(() =>
      throttle.assertNotLocked("ADMIN@ruangtumbuh.id", "10.0.0.9"),
    );

    expect(error).toMatchObject({
      code: "RATE_LIMITED",
      httpStatus: HttpStatus.TOO_MANY_REQUESTS,
      message:
        "Terlalu banyak percobaan masuk admin. Coba lagi dalam 15 menit.",
      retryAfter: ADMIN_LOGIN_FAILURE_WINDOW_SECONDS,
    });
  });

  it(`mengunci per IP setelah ${ADMIN_LOGIN_IP_FAILURE_LIMIT} kegagalan lintas email`, async () => {
    const redis = new FakeRedis();
    const throttle = new AdminLoginThrottleService(redis);

    for (let attempt = 0; attempt < ADMIN_LOGIN_IP_FAILURE_LIMIT; attempt++) {
      await throttle.recordFailure(
        `admin${attempt}@ruangtumbuh.id`,
        "10.0.0.7",
      );
    }

    const error = await catchError(() =>
      throttle.assertNotLocked("admin.baru@ruangtumbuh.id", "10.0.0.7"),
    );

    expect(error).toMatchObject({
      code: "RATE_LIMITED",
      httpStatus: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it("memakai kunci Redis terpisah dari login publik dan menyimpan hash email", async () => {
    const redis = new FakeRedis();
    const throttle = new AdminLoginThrottleService(redis);

    await throttle.recordFailure("admin@ruangtumbuh.id", "10.0.0.1");

    const keys = [...redis.values.keys()];
    expect(keys.some((key) => key.startsWith("admin-login:fail:email:"))).toBe(
      true,
    );
    expect(keys.some((key) => key.startsWith("login:fail:"))).toBe(false);
    expect(keys.some((key) => key.includes("admin@ruangtumbuh.id"))).toBe(false);
  });

  it("reset menghapus penghitung kegagalan email setelah login sukses", async () => {
    const redis = new FakeRedis();
    const throttle = new AdminLoginThrottleService(redis);

    for (
      let attempt = 0;
      attempt < ADMIN_LOGIN_EMAIL_FAILURE_LIMIT - 1;
      attempt++
    ) {
      await throttle.recordFailure("admin@ruangtumbuh.id", "10.0.0.1");
    }
    await throttle.reset("admin@ruangtumbuh.id");

    await expect(
      throttle.assertNotLocked("admin@ruangtumbuh.id", "10.0.0.1"),
    ).resolves.toBeUndefined();
  });

  it("Redis mati: 503 SERVICE_UNAVAILABLE (gagal tertutup)", async () => {
    const redis = new FakeRedis();
    redis.failing = true;
    const throttle = new AdminLoginThrottleService(redis);

    await expect(
      throttle.assertNotLocked("admin@ruangtumbuh.id", "10.0.0.1"),
    ).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
    });
  });
});
