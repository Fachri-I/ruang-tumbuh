import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { DomainError } from "../errors/domain-error.js";
import { REDIS, type RedisClient } from "./redis.types.js";

const RATE_LIMITED_MESSAGE =
  "Terlalu banyak permintaan. Coba lagi sebentar lagi.";

/**
 * Pembatas fixed-window sederhana untuk endpoint publik (DESIGN_PLAN 3.8.1).
 * Saat Redis tidak tersedia pembatas gagal terbuka agar ketersediaan terjaga;
 * hanya login yang sengaja gagal tertutup (`LoginThrottleService`).
 */
@Injectable()
export class RateLimitService {
  private readonly logger = new Logger(RateLimitService.name);

  constructor(@Inject(REDIS) private readonly redis: RedisClient) {}

  async assertWithin(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<void> {
    try {
      const count = await this.redis.incr(key);
      if (count === 1) {
        await this.redis.expire(key, windowSeconds);
      }

      if (count > limit) {
        const ttl = await this.redis.ttl(key);
        throw new DomainError(
          "RATE_LIMITED",
          HttpStatus.TOO_MANY_REQUESTS,
          RATE_LIMITED_MESSAGE,
          undefined,
          ttl > 0 ? Math.ceil(ttl) : windowSeconds,
        );
      }
    } catch (error) {
      if (error instanceof DomainError) {
        throw error;
      }

      this.logger.warn(
        `[rate_limit_unavailable] error=${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
