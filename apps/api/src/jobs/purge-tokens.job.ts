import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  emailVerificationTokens,
  passwordResetTokens,
} from "@ruang-tumbuh/db";
import { lt, or } from "drizzle-orm";
import { DB, type DbConnection } from "../common/db/db.module.js";
import { TOKEN_RETENTION_DAYS } from "./job.types.js";

export interface PurgeTokensResult {
  emailVerificationTokens: number;
  passwordResetTokens: number;
}

/**
 * `purge-tokens` (BACKEND 8.4, security Bagian 6): hapus token verifikasi dan
 * reset yang sudah 7 hari lewat dari `expires_at` atau `used_at`. Baris akun
 * tidak disentuh.
 */
@Injectable()
export class PurgeTokensJob {
  private readonly logger = new Logger(PurgeTokensJob.name);

  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  async run(now: Date = new Date()): Promise<PurgeTokensResult> {
    const cutoff = new Date(
      now.getTime() - TOKEN_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    );

    const deletedEmailTokens = await this.connection.db
      .delete(emailVerificationTokens)
      .where(
        or(
          lt(emailVerificationTokens.expiresAt, cutoff),
          lt(emailVerificationTokens.usedAt, cutoff),
        ),
      )
      .returning({ id: emailVerificationTokens.id });

    const deletedResetTokens = await this.connection.db
      .delete(passwordResetTokens)
      .where(
        or(
          lt(passwordResetTokens.expiresAt, cutoff),
          lt(passwordResetTokens.usedAt, cutoff),
        ),
      )
      .returning({ id: passwordResetTokens.id });

    const result: PurgeTokensResult = {
      emailVerificationTokens: deletedEmailTokens.length,
      passwordResetTokens: deletedResetTokens.length,
    };

    this.logger.log(
      `[purge_tokens] emailVerificationTokens=${result.emailVerificationTokens} passwordResetTokens=${result.passwordResetTokens} cutoff=${cutoff.toISOString()}`,
    );

    return result;
  }
}
