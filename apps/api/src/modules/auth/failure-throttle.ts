import { createHash } from "node:crypto";
import { HttpStatus } from "@nestjs/common";
import { DomainError } from "../../common/errors/domain-error.js";
import type { RedisClient } from "../../common/redis/redis.types.js";

export interface FailureThrottleOptions {
  /** Awalan kunci Redis, mis. `login` atau `admin-login`. */
  keyPrefix: string;
  emailLimit: number;
  ipLimit: number;
  windowSeconds: number;
  lockedMessage: string;
  unavailableMessage: string;
}

/**
 * Penghitung percobaan login yang gagal saja (S-03). Kunci email disimpan
 * sebagai hash SHA-256 agar alamat email mentah tidak masuk Redis.
 * Dipakai bersama oleh login publik (A-05) dan login admin (A-35) dengan
 * batas berbeda; saat Redis tidak tersedia, pemanggil gagal tertutup `503`.
 */
export class FailureThrottle {
  constructor(
    private readonly redis: RedisClient,
    private readonly options: FailureThrottleOptions,
  ) {}

  async assertNotLocked(email: string, ip: string): Promise<void> {
    const keyEmail = this.emailKey(email);
    const keyIp = this.ipKey(ip);

    const [emailValue, ipValue] = await this.withRedis(() =>
      Promise.all([this.redis.get(keyEmail), this.redis.get(keyIp)]),
    );

    const emailFailures = Number(emailValue ?? 0);
    const ipFailures = Number(ipValue ?? 0);
    const emailLocked = emailFailures >= this.options.emailLimit;
    const ipLocked = ipFailures >= this.options.ipLimit;

    if (!emailLocked && !ipLocked) {
      return;
    }

    const [emailTtl, ipTtl] = await this.withRedis(() =>
      Promise.all([this.redis.ttl(keyEmail), this.redis.ttl(keyIp)]),
    );
    const remaining = Math.max(
      emailLocked ? emailTtl : 0,
      ipLocked ? ipTtl : 0,
      0,
    );

    throw this.rateLimited(
      remaining > 0 ? Math.ceil(remaining) : this.options.windowSeconds,
    );
  }

  async recordFailure(email: string, ip: string): Promise<void> {
    const keyEmail = this.emailKey(email);
    const keyIp = this.ipKey(ip);

    await this.withRedis(async () => {
      const [emailCount, ipCount] = await Promise.all([
        this.redis.incr(keyEmail),
        this.redis.incr(keyIp),
      ]);

      const expirations: Promise<number>[] = [];
      if (emailCount === 1) {
        expirations.push(
          this.redis.expire(keyEmail, this.options.windowSeconds),
        );
      }
      if (ipCount === 1) {
        expirations.push(this.redis.expire(keyIp, this.options.windowSeconds));
      }
      await Promise.all(expirations);
    });
  }

  async reset(email: string): Promise<void> {
    await this.withRedis(() => this.redis.del(this.emailKey(email)));
  }

  private emailKey(email: string): string {
    const hash = createHash("sha256").update(email.toLowerCase()).digest("hex");
    return `${this.options.keyPrefix}:fail:email:${hash}`;
  }

  private ipKey(ip: string): string {
    return `${this.options.keyPrefix}:fail:ip:${ip}`;
  }

  private rateLimited(retryAfter: number): DomainError {
    return new DomainError(
      "RATE_LIMITED",
      HttpStatus.TOO_MANY_REQUESTS,
      this.options.lockedMessage,
      undefined,
      retryAfter,
    );
  }

  private async withRedis<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch {
      throw new DomainError(
        "SERVICE_UNAVAILABLE",
        HttpStatus.SERVICE_UNAVAILABLE,
        this.options.unavailableMessage,
      );
    }
  }
}
