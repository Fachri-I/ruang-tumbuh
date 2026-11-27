import { createHash, randomBytes } from "node:crypto";
import { Inject, Injectable, Optional } from "@nestjs/common";
import {
  emailVerificationTokens,
  passwordResetTokens,
} from "@ruang-tumbuh/db";
import type { TokenAccountType } from "@ruang-tumbuh/shared";
import { and, eq, isNull } from "drizzle-orm";
import { DB, type DbConnection } from "../../common/db/db.module.js";
import type { AfterCommit } from "../../common/db/after-commit.js";
import { withTx } from "../../common/db/with-tx.js";
import { EmailProducer } from "../../common/email/email-producer.service.js";

/** Token verifikasi email berlaku 24 jam (DESIGN_PLAN A-03). */
export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Token acak 32 byte (43 karakter base64url) sesuai A-03. Token mentah hanya
 * dikirim ke pemilik email; database menyimpan hash SHA-256.
 */
export function generateEmailVerificationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashEmailVerificationToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function emailVerificationExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + EMAIL_VERIFICATION_TTL_MS);
}

/** Token reset kata sandi berlaku 1 jam (DESIGN_PLAN A-08). */
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export function generatePasswordResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashPasswordResetToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function passwordResetExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + PASSWORD_RESET_TTL_MS);
}

export interface IssuedEmailVerification {
  token: string;
  expiresAt: Date;
}

export interface IssuedPasswordReset {
  token: string;
  expiresAt: Date;
}

/**
 * Penerbitan token verifikasi email. Token aktif sebelumnya dibatalkan agar
 * hanya tautan terbaru yang berlaku (A-03).
 *
 * Pengiriman email lewat antrean BullMQ dihubungkan pada W2-09; pemanggil
 * tetap menerima token agar kontrak "emailVerificationSent" terpenuhi.
 */
@Injectable()
export class TokenService {
  constructor(
    @Inject(DB) private readonly connection: DbConnection,
    @Optional() private readonly email?: EmailProducer,
  ) {}

  async issueEmailVerification(
    accountType: TokenAccountType,
    accountId: string,
  ): Promise<IssuedEmailVerification> {
    const token = generateEmailVerificationToken();
    const tokenHash = hashEmailVerificationToken(token);
    const expiresAt = emailVerificationExpiry();

    // Email hanya diantrekan setelah transaksi token commit (BACKEND 8.3).
    const afterCommit: AfterCommit[] = [];
    if (this.email) {
      afterCommit.push(async () => {
        await this.email!.enqueueVerification(accountType, accountId, token);
      });
    }

    await withTx(
      this.connection.db,
      async (tx) => {
        await tx
          .update(emailVerificationTokens)
          .set({ usedAt: new Date() })
          .where(
            and(
              eq(emailVerificationTokens.accountType, accountType),
              eq(emailVerificationTokens.accountId, accountId),
              isNull(emailVerificationTokens.usedAt),
            ),
          );

        await tx.insert(emailVerificationTokens).values({
          accountType,
          accountId,
          tokenHash,
          expiresAt,
        });
      },
      afterCommit,
    );

    return { token, expiresAt };
  }

  /**
   * A-08: menerbitkan token reset 1 jam dan membatalkan token aktif
   * sebelumnya. Email `reset-password` diantrekan setelah commit.
   */
  async issuePasswordReset(
    accountType: TokenAccountType,
    accountId: string,
  ): Promise<IssuedPasswordReset> {
    const token = generatePasswordResetToken();
    const tokenHash = hashPasswordResetToken(token);
    const expiresAt = passwordResetExpiry();

    const afterCommit: AfterCommit[] = [];
    if (this.email) {
      afterCommit.push(async () => {
        await this.email!.enqueuePasswordReset(accountType, accountId, token);
      });
    }

    await withTx(
      this.connection.db,
      async (tx) => {
        await tx
          .update(passwordResetTokens)
          .set({ usedAt: new Date() })
          .where(
            and(
              eq(passwordResetTokens.accountType, accountType),
              eq(passwordResetTokens.accountId, accountId),
              isNull(passwordResetTokens.usedAt),
            ),
          );

        await tx.insert(passwordResetTokens).values({
          accountType,
          accountId,
          tokenHash,
          expiresAt,
        });
      },
      afterCommit,
    );

    return { token, expiresAt };
  }

  /**
   * Pemberitahuan "kata sandi diubah" (A-09, A-10). Tidak ada token di job;
   * kegagalan antrean tidak menggagalkan respons (BACKEND 8.3).
   */
  async notifyPasswordChanged(
    accountType: TokenAccountType,
    accountId: string,
  ): Promise<void> {
    if (!this.email) {
      return;
    }

    await this.email.enqueuePasswordChanged(accountType, accountId);
  }
}
