import { Inject, Injectable } from "@nestjs/common";
import { REDIS, type RedisClient } from "../../common/redis/redis.types.js";
import { FailureThrottle } from "./failure-throttle.js";

export const ADMIN_LOGIN_EMAIL_FAILURE_LIMIT = 5;
export const ADMIN_LOGIN_IP_FAILURE_LIMIT = 10;
export const ADMIN_LOGIN_FAILURE_WINDOW_SECONDS = 15 * 60;

/**
 * Throttle login admin A-35: 5 gagal per 15 menit per email dan 10 per IP
 * (DESIGN_PLAN 3.8.1). Lebih ketat daripada login publik dan gagal tertutup
 * `503` bila Redis mati (S-06).
 */
@Injectable()
export class AdminLoginThrottleService {
  private readonly throttle: FailureThrottle;

  constructor(@Inject(REDIS) redis: RedisClient) {
    this.throttle = new FailureThrottle(redis, {
      keyPrefix: "admin-login",
      emailLimit: ADMIN_LOGIN_EMAIL_FAILURE_LIMIT,
      ipLimit: ADMIN_LOGIN_IP_FAILURE_LIMIT,
      windowSeconds: ADMIN_LOGIN_FAILURE_WINDOW_SECONDS,
      lockedMessage:
        "Terlalu banyak percobaan masuk admin. Coba lagi dalam 15 menit.",
      unavailableMessage:
        "Layanan login admin sedang tidak tersedia. Coba lagi sebentar lagi.",
    });
  }

  assertNotLocked(email: string, ip: string): Promise<void> {
    return this.throttle.assertNotLocked(email, ip);
  }

  recordFailure(email: string, ip: string): Promise<void> {
    return this.throttle.recordFailure(email, ip);
  }

  reset(email: string): Promise<void> {
    return this.throttle.reset(email);
  }
}
