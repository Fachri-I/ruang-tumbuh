import { createHash } from "node:crypto";
import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { DomainError } from "../../common/errors/domain-error.js";
import { REDIS, type RedisClient } from "../../common/redis/redis.types.js";

/** Jeda minimum antar permintaan kirim ulang (A-04). */
export const RESEND_COOLDOWN_SECONDS = 60;

/** Batas kirim ulang per jam per email (DESIGN_PLAN 3.8.1). */
export const RESEND_HOURLY_LIMIT = 5;

const RESEND_HOURLY_WINDOW_SECONDS = 60 * 60;

const RATE_LIMITED_MESSAGE =
  "Terlalu banyak permintaan tautan verifikasi. Coba lagi nanti.";

function emailHash(email: string): string {
  return createHash("sha256").update(email.toLowerCase()).digest("hex");
}

function cooldownKey(email: string): string {
  return `resend:${emailHash(email)}`;
}

function hourlyKey(email: string): string {
  return `resend:hour:${emailHash(email)}`;
}

function rateLimited(retryAfter: number): DomainError {
  return new DomainError(
    "RATE_LIMITED",
    HttpStatus.TOO_MANY_REQUESTS,
    RATE_LIMITED_MESSAGE,
    undefined,
    retryAfter,
  );
}

/**
 * Jeda A-04: satu permintaan per 60 detik dan maksimal lima per jam per
 * email (DESIGN_PLAN 3.8.1, BACKEND 6.1). Kunci memakai hash email agar
 * alamat mentah tidak disimpan di Redis.
 *
 * Saat Redis tidak tersedia, pembatas gagal terbuka (ketersediaan); respons
 * tetap seragam dan email bisa diminta kembali setelah Redis pulih.
 */
@Injectable()
export class ResendThrottleService {
  private readonly logger = new Logger(ResendThrottleService.name);

  constructor(@Inject(REDIS) private readonly redis: RedisClient) {}

  async assertAllowed(email: string): Promise<void> {
    const normalized = email.toLowerCase();
    const key = cooldownKey(normalized);

    let acquired: "OK" | null;
    try {
      acquired = await this.redis.set(
        key,
        "1",
        "EX",
        RESEND_COOLDOWN_SECONDS,
        "NX",
      );
    } catch (error) {
      this.logger.warn(
        `[resend_throttle_unavailable] error=${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }

    if (acquired === null) {
      const ttl = await this.readTtl(key, RESEND_COOLDOWN_SECONDS);
      throw rateLimited(ttl);
    }

    const hourKey = hourlyKey(normalized);
    let attempts: number;
    try {
      attempts = await this.redis.incr(hourKey);
      if (attempts === 1) {
        await this.redis.expire(hourKey, RESEND_HOURLY_WINDOW_SECONDS);
      }
    } catch (error) {
      this.logger.warn(
        `[resend_throttle_unavailable] error=${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }

    if (attempts > RESEND_HOURLY_LIMIT) {
      const ttl = await this.readTtl(hourKey, RESEND_HOURLY_WINDOW_SECONDS);
      throw rateLimited(ttl);
    }
  }

  private async readTtl(key: string, fallback: number): Promise<number> {
    try {
      const ttl = await this.redis.ttl(key);
      return ttl > 0 ? Math.ceil(ttl) : fallback;
    } catch {
      return fallback;
    }
  }
}
