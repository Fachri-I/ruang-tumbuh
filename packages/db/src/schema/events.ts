import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
  check,
} from "drizzle-orm/pg-core";
import type { DynamicFormField } from "@ruang-tumbuh/shared";
import { eventStatusEnum, eventCategoryEnum } from "./enums.js";
import { organizations } from "./organizations.js";

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "restrict" }),
    title: varchar("title", { length: 255 }).notNull(),
    category: eventCategoryEnum("category"),
    location: varchar("location", { length: 255 }),
    description: text("description"),
    posterKey: varchar("poster_key", { length: 512 }),
    eventDate: timestamp("event_date", { withTimezone: true }),
    registrationDeadline: timestamp("registration_deadline", {
      withTimezone: true,
    }),
    maxQuota: integer("max_quota"),
    currentRegistered: integer("current_registered").notNull().default(0),
    requiresSelection: boolean("requires_selection").notNull().default(false),
    dynamicFormSchema: jsonb("dynamic_form_schema")
      .$type<DynamicFormField[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    status: eventStatusEnum("status").notNull().default("DRAFT"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    cancellationReason: text("cancellation_reason"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "chk_max_quota",
      sql`${t.maxQuota} IS NULL OR (${t.maxQuota} > 0 AND ${t.maxQuota} <= 100000)`,
    ),
    check(
      "chk_quota",
      sql`${t.currentRegistered} >= 0 AND (${t.maxQuota} IS NULL OR ${t.currentRegistered} <= ${t.maxQuota})`,
    ),
    check(
      "chk_dates",
      sql`${t.eventDate} IS NULL OR ${t.registrationDeadline} IS NULL OR ${t.registrationDeadline} <= ${t.eventDate}`,
    ),
    check(
      "chk_complete",
      sql`${t.status} = 'DRAFT' OR (${t.category} IS NOT NULL AND ${t.location} IS NOT NULL AND ${t.description} IS NOT NULL AND ${t.eventDate} IS NOT NULL AND ${t.registrationDeadline} IS NOT NULL AND ${t.maxQuota} IS NOT NULL)`,
    ),
    check(
      "chk_published_at",
      sql`(${t.status} = 'DRAFT') = (${t.publishedAt} IS NULL)`,
    ),
    check(
      "chk_cancel",
      sql`${t.status} <> 'CANCELLED' OR (${t.cancellationReason} IS NOT NULL AND ${t.cancelledAt} IS NOT NULL)`,
    ),
    check(
      "chk_draft_delete",
      sql`${t.deletedAt} IS NULL OR ${t.status} = 'DRAFT'`,
    ),
    check(
      "chk_form_array",
      sql`jsonb_typeof(${t.dynamicFormSchema}) = 'array' AND jsonb_array_length(${t.dynamicFormSchema}) <= 10`,
    ),
    index("idx_events_catalog")
      .on(t.publishedAt.desc(), t.id.desc())
      .where(sql`${t.status} = 'PUBLISHED' AND ${t.deletedAt} IS NULL`),
    index("idx_events_deadline").on(t.status, t.registrationDeadline),
    index("idx_events_organizer")
      .on(t.organizerId, t.updatedAt.desc())
      .where(sql`${t.deletedAt} IS NULL`),
  ],
);

export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
