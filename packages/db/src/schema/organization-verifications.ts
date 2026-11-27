import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { verificationStatusEnum } from "./enums.js";
import { organizations } from "./organizations.js";
import { admins } from "./admins.js";

export const organizationVerifications = pgTable(
  "organization_verifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    status: verificationStatusEnum("status").notNull().default("PENDING"),
    notes: text("notes"),
    reviewedBy: uuid("reviewed_by").references(() => admins.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "chk_orgver_reviewed",
      sql`${t.status} = 'PENDING' OR ${t.reviewedAt} IS NOT NULL`,
    ),
    check(
      "chk_orgver_notes",
      sql`${t.status} NOT IN ('REJECTED', 'NEED_MORE_DOCS') OR (${t.notes} IS NOT NULL AND length(btrim(${t.notes})) > 0)`,
    ),
    index("idx_orgver_org").on(t.organizationId, t.createdAt.desc()),
    index("idx_orgver_queue").on(t.status, t.createdAt),
    uniqueIndex("uq_orgver_one_pending")
      .on(t.organizationId)
      .where(sql`${t.status} = 'PENDING'`),
  ],
);

export type OrganizationVerification =
  typeof organizationVerifications.$inferSelect;
export type NewOrganizationVerification =
  typeof organizationVerifications.$inferInsert;
