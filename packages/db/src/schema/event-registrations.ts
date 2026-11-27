import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { registrationStatusEnum } from "./enums.js";
import { events } from "./events.js";
import { students } from "./students.js";

export const eventRegistrations = pgTable(
  "event_registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    dynamicFormResponses: jsonb("dynamic_form_responses")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    status: registrationStatusEnum("status").notNull().default("REGISTERED"),
    registrationDate: timestamp("registration_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    decisionNote: text("decision_note"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_registration").on(t.eventId, t.studentId),
    check(
      "chk_reg_cancelled",
      sql`(${t.status} = 'CANCELLED') = (${t.cancelledAt} IS NOT NULL)`,
    ),
    check(
      "chk_reg_rejected",
      sql`${t.status} <> 'REJECTED' OR ${t.decidedAt} IS NOT NULL`,
    ),
    check(
      "chk_reg_responses",
      sql`jsonb_typeof(${t.dynamicFormResponses}) = 'object'`,
    ),
    index("idx_reg_student").on(t.studentId, t.registrationDate.desc()),
    index("idx_reg_event_status").on(t.eventId, t.status),
    index("idx_reg_date").on(t.registrationDate),
  ],
);

export type EventRegistration = typeof eventRegistrations.$inferSelect;
export type NewEventRegistration = typeof eventRegistrations.$inferInsert;
