import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { organizationVerifications } from "./organization-verifications.js";

export const organizationVerificationDocuments = pgTable(
  "organization_verification_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    verificationId: uuid("verification_id")
      .notNull()
      .references(() => organizationVerifications.id, {
        onDelete: "restrict",
      }),
    documentKey: varchar("document_key", { length: 512 }).notNull(),
    originalFilename: varchar("original_filename", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    purgedAt: timestamp("purged_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "chk_orgverdoc_size",
      sql`${t.sizeBytes} > 0 AND ${t.sizeBytes} <= 5242880`,
    ),
    uniqueIndex("uq_orgverdoc_key").on(t.documentKey),
    index("idx_orgverdoc_verification").on(t.verificationId),
  ],
);

export type OrganizationVerificationDocument =
  typeof organizationVerificationDocuments.$inferSelect;
export type NewOrganizationVerificationDocument =
  typeof organizationVerificationDocuments.$inferInsert;
