import { createHash } from "node:crypto";
import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  type IssuedSession,
  SessionService,
} from "../../common/auth/session.service.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { RateLimitService } from "../../common/redis/rate-limit.service.js";
import { AuthRepository } from "./auth.repository.js";
import { PasswordService } from "./password.service.js";
import { TASK_SCHEDULER, type TaskScheduler } from "./task-scheduler.js";
import {
  hashPasswordResetToken,
  TokenService,
} from "./token.service.js";

/**
 * Pesan A-08 yang sama untuk email terdaftar dan tidak terdaftar
 * (anti-enumerasi, DESIGN_PLAN 3.5 nomor 6).
 */
export const FORGOT_PASSWORD_MESSAGE =
  "Jika alamat itu terdaftar, kami telah mengirim tautan pengaturan ulang.";

/** Batas A-08: 3 per jam per email dan 10 per jam per IP. */
export const FORGOT_PASSWORD_EMAIL_LIMIT = 3;
export const FORGOT_PASSWORD_IP_LIMIT = 10;
export const FORGOT_PASSWORD_WINDOW_SECONDS = 60 * 60;

/** Batas A-09: 10 permintaan token per 10 menit per IP. */
export const RESET_PASSWORD_IP_LIMIT = 10;
export const RESET_PASSWORD_IP_WINDOW_SECONDS = 10 * 60;

/** Batas A-10: 5 percobaan per 10 menit per akun. */
export const CHANGE_PASSWORD_LIMIT = 5;
export const CHANGE_PASSWORD_WINDOW_SECONDS = 10 * 60;

const TOKEN_INVALID_MESSAGE =
  "Tautan pengaturan ulang kata sandi tidak valid atau sudah kedaluwarsa.";

const PASSWORD_POLICY_MESSAGE =
  "Kata sandi baru tidak boleh sama dengan kata sandi lama.";

const CURRENT_PASSWORD_MESSAGE = "Kata sandi saat ini salah.";

export interface ForgotPasswordResult {
  message: string;
}

export interface ResetPasswordResult {
  reset: true;
}

export interface ChangePasswordResult {
  changed: true;
  session: IssuedSession;
}

function tokenInvalid(): DomainError {
  return new DomainError(
    "TOKEN_INVALID_OR_EXPIRED",
    HttpStatus.BAD_REQUEST,
    TOKEN_INVALID_MESSAGE,
  );
}

function passwordPolicy(): DomainError {
  return new DomainError(
    "VALIDATION_FAILED",
    HttpStatus.UNPROCESSABLE_ENTITY,
    "Validasi data permintaan gagal",
    [
      {
        field: "newPassword",
        code: "PASSWORD_POLICY",
        message: PASSWORD_POLICY_MESSAGE,
      },
    ],
  );
}

function currentPasswordIncorrect(): DomainError {
  return new DomainError(
    "VALIDATION_FAILED",
    HttpStatus.UNPROCESSABLE_ENTITY,
    "Validasi data permintaan gagal",
    [
      {
        field: "currentPassword",
        code: "CURRENT_PASSWORD_INCORRECT",
        message: CURRENT_PASSWORD_MESSAGE,
      },
    ],
  );
}

function unauthenticated(): DomainError {
  return new DomainError(
    "UNAUTHORIZED",
    HttpStatus.UNAUTHORIZED,
    "Sesi tidak valid. Silakan masuk kembali.",
  );
}

function emailHash(email: string): string {
  return createHash("sha256").update(email).digest("hex");
}

/**
 * A-08, A-09, dan A-10. A-08 hanya memeriksa batas laju lalu menjadwalkan
 * pencarian akun dan pengantrean email setelah respons agar pesan dan waktu
 * respons seragam. A-09 dan A-10 mengisi `password_changed_at` sehingga
 * seluruh sesi lama berhenti berlaku (D-13, S-02).
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly repository: AuthRepository,
    private readonly tokens: TokenService,
    private readonly passwords: PasswordService,
    private readonly rateLimit: RateLimitService,
    private readonly sessions: SessionService,
    @Inject(TASK_SCHEDULER) private readonly scheduler: TaskScheduler,
  ) {}

  async forgotPassword(
    email: string,
    ip: string,
  ): Promise<ForgotPasswordResult> {
    const normalized = email.trim().toLowerCase();
    const hashed = emailHash(normalized);

    await this.rateLimit.assertWithin(
      `forgot:email:${hashed}`,
      FORGOT_PASSWORD_EMAIL_LIMIT,
      FORGOT_PASSWORD_WINDOW_SECONDS,
    );
    await this.rateLimit.assertWithin(
      `forgot:ip:${ip}`,
      FORGOT_PASSWORD_IP_LIMIT,
      FORGOT_PASSWORD_WINDOW_SECONDS,
    );

    this.scheduler.schedule(() => this.deliverReset(normalized));

    return { message: FORGOT_PASSWORD_MESSAGE };
  }

  async resetPassword(
    token: string,
    newPassword: string,
    ip: string,
  ): Promise<ResetPasswordResult> {
    await this.rateLimit.assertWithin(
      `reset:ip:${ip}`,
      RESET_PASSWORD_IP_LIMIT,
      RESET_PASSWORD_IP_WINDOW_SECONDS,
    );

    const tokenHash = hashPasswordResetToken(token);
    const account = await this.repository.findAccountByResetToken(tokenHash);

    if (!account) {
      throw tokenInvalid();
    }

    // S-01: kata sandi baru tidak boleh sama dengan yang lama. Pemeriksaan
    // dilakukan sebelum hashing/transaksi agar token tidak terpakai sia-sia.
    if (await this.passwords.verify(account.passwordHash, newPassword)) {
      throw passwordPolicy();
    }

    const passwordHash = await this.passwords.hash(newPassword);
    const updated = await this.repository.resetPassword(
      tokenHash,
      passwordHash,
    );

    if (!updated) {
      throw tokenInvalid();
    }

    await this.tokens.notifyPasswordChanged(
      updated.accountType,
      updated.id,
    );

    return { reset: true };
  }

  async changePassword(
    account: AuthenticatedAccount,
    currentPassword: string,
    newPassword: string,
  ): Promise<ChangePasswordResult> {
    // A-10 hanya untuk mahasiswa dan penyelenggara (S, O); admin diatur
    // lewat skrip rotasi (S-07).
    if (account.accountType === "ADMIN") {
      throw unauthenticated();
    }

    await this.rateLimit.assertWithin(
      `change-password:acct:${account.id}`,
      CHANGE_PASSWORD_LIMIT,
      CHANGE_PASSWORD_WINDOW_SECONDS,
    );

    const currentHash = await this.repository.findPasswordHash(
      account.accountType,
      account.id,
    );

    if (!currentHash) {
      throw unauthenticated();
    }

    if (!(await this.passwords.verify(currentHash, currentPassword))) {
      throw currentPasswordIncorrect();
    }

    if (currentPassword === newPassword) {
      throw passwordPolicy();
    }

    const passwordHash = await this.passwords.hash(newPassword);
    const passwordChangedAt = await this.repository.updatePassword(
      account.accountType,
      account.id,
      passwordHash,
    );

    if (!passwordChangedAt) {
      throw unauthenticated();
    }

    await this.tokens.notifyPasswordChanged(
      account.accountType,
      account.id,
    );

    // Sesi ini diterbitkan ulang agar tidak ikut dicabut oleh
    // `password_changed_at` (A-10, BACKEND 5.2).
    const session = await this.sessions.issue(
      {
        id: account.id,
        accountType: account.accountType,
        role: account.role,
        passwordChangedAt,
      },
      "public",
    );

    return { changed: true, session };
  }

  /**
   * Dijalankan setelah respons `202`. Akun yang tidak ada (termasuk admin)
   * dilewati tanpa jejak dan tanpa mengubah respons.
   */
  private async deliverReset(email: string): Promise<void> {
    try {
      const account = await this.repository.findAccountForPasswordReset(email);
      if (!account) {
        return;
      }

      await this.tokens.issuePasswordReset(account.accountType, account.id);
    } catch (error) {
      this.logger.error(
        `[forgot_password_failed] error=${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
