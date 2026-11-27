import { Inject, Injectable } from "@nestjs/common";
import { REDIS, type RedisClient } from "../../common/redis/redis.types.js";
import { FailureThrottle } from "./failure-throttle.js";

export const LOGIN_EMAIL_FAILURE_LIMIT = 5;
export const LOGIN_IP_FAILURE_LIMIT = 20;
export const LOGIN_FAILURE_WINDOW_SECONDS = 10 * 60;

/**
 * Throttle login publik A-05: 5 gagal per 10 menit per email dan 20 per IP
 * (DESIGN_PLAN 3.8.1). Hanya kegagalan yang dihitung (S-03).
 */
@Injectable()
export class LoginThrottleService {
  private readonly throttle: FailureThrottle;

  constructor(@Inject(REDIS) redis: RedisClient) {
    this.throttle = new FailureThrottle(redis, {
      keyPrefix: "login",
      emailLimit: LOGIN_EMAIL_FAILURE_LIMIT,
      ipLimit: LOGIN_IP_FAILURE_LIMIT,
      windowSeconds: LOGIN_FAILURE_WINDOW_SECONDS,
      lockedMessage:
        "Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit.",
      unavailableMessage:
        "Layanan login sedang tidak tersedia. Coba lagi sebentar lagi.",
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
