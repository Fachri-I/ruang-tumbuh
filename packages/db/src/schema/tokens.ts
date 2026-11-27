import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  char,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { tokenAccountTypeEnum } from "./enums.js";

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountType: tokenAccountTypeEnum("account_type").notNull(),
    accountId: uuid("account_id").notNull(),
    tokenHash: char("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_evt_hash").on(t.tokenHash),
    index("idx_evt_account")
      .on(t.accountType, t.accountId)
      .where(sql`${t.usedAt} IS NULL`),
  ],
);

export type EmailVerificationToken =
  typeof emailVerificationTokens.$inferSelect;
export type NewEmailVerificationToken =
  typeof emailVerificationTokens.$inferInsert;

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountType: tokenAccountTypeEnum("account_type").notNull(),
    accountId: uuid("account_id").notNull(),
    tokenHash: char("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_prt_hash").on(t.tokenHash),
    index("idx_prt_account")
      .on(t.accountType, t.accountId)
      .where(sql`${t.usedAt} IS NULL`),
  ],
);

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type NewPasswordResetToken = typeof passwordResetTokens.$inferInsert;
