import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import type { TokenAccountType } from "@ruang-tumbuh/shared";
import { DomainError } from "../../common/errors/domain-error.js";
import { RateLimitService } from "../../common/redis/rate-limit.service.js";
import { AuthRepository } from "./auth.repository.js";
import { ResendThrottleService } from "./resend-throttle.service.js";
import { TASK_SCHEDULER, type TaskScheduler } from "./task-scheduler.js";
import {
  hashEmailVerificationToken,
  TokenService,
} from "./token.service.js";

/**
 * Pesan A-04 yang sama untuk email tidak terdaftar, sudah terverifikasi, dan
 * terdaftar tetapi belum terverifikasi (anti-enumerasi, DESIGN_PLAN 3.8.5).
 */
export const RESEND_VERIFICATION_MESSAGE =
  "Jika alamat itu terdaftar dan belum terverifikasi, kami telah mengirim tautan baru.";

const TOKEN_INVALID_MESSAGE =
  "Tautan verifikasi tidak valid atau sudah kedaluwarsa.";

/** Batas A-03: 10 permintaan per 10 menit per IP (DESIGN_PLAN 3.8.1). */
export const VERIFY_EMAIL_IP_LIMIT = 10;
export const VERIFY_EMAIL_IP_WINDOW_SECONDS = 10 * 60;

export interface VerifyEmailResult {
  accountType: TokenAccountType;
  verified: true;
}

export interface ResendVerificationResult {
  message: string;
}

function tokenInvalid(): DomainError {
  return new DomainError(
    "TOKEN_INVALID_OR_EXPIRED",
    HttpStatus.BAD_REQUEST,
    TOKEN_INVALID_MESSAGE,
  );
}

/**
 * A-03 dan A-04. Verifikasi berjalan sinkron (pengguna menunggu hasil),
 * sedangkan kirim ulang hanya melakukan pemeriksaan jeda lalu menjadwalkan
 * pencarian akun dan pengantrean email setelah respons dikirim agar waktu
 * respons seragam (BACKEND 5.5, 6.1).
 */
@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  constructor(
    private readonly repository: AuthRepository,
    private readonly tokens: TokenService,
    private readonly resendThrottle: ResendThrottleService,
    private readonly rateLimit: RateLimitService,
    @Inject(TASK_SCHEDULER) private readonly scheduler: TaskScheduler,
  ) {}

  async verifyEmail(token: string, ip: string): Promise<VerifyEmailResult> {
    await this.rateLimit.assertWithin(
      `verify:ip:${ip}`,
      VERIFY_EMAIL_IP_LIMIT,
      VERIFY_EMAIL_IP_WINDOW_SECONDS,
    );

    const accountType = await this.repository.consumeEmailVerification(
      hashEmailVerificationToken(token),
    );

    if (!accountType) {
      throw tokenInvalid();
    }

    return { accountType, verified: true };
  }

  async resendVerification(email: string): Promise<ResendVerificationResult> {
    const normalized = email.trim().toLowerCase();

    await this.resendThrottle.assertAllowed(normalized);
    this.scheduler.schedule(() => this.deliverVerification(normalized));

    return { message: RESEND_VERIFICATION_MESSAGE };
  }

  /**
   * Dijalankan setelah respons `202`. Akun yang tidak ada atau sudah
   * terverifikasi dilewati tanpa jejak dan tanpa mengubah respons.
   */
  private async deliverVerification(email: string): Promise<void> {
    try {
      const account = await this.repository.findUnverifiedAccount(email);
      if (!account) {
        return;
      }

      await this.tokens.issueEmailVerification(
        account.accountType,
        account.id,
      );
    } catch (error) {
      this.logger.error(
        `[resend_verification_failed] error=${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
