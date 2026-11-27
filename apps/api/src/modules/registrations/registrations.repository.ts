import { Inject, Injectable } from "@nestjs/common";
import {
  eventRegistrations,
  events,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import type {
  DynamicFormField,
  EventCategory,
  EventStatus,
  RegistrationStatus,
  StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  sql,
  type SQL,
} from "drizzle-orm";
import { DB, type DbConnection } from "../../common/db/db.module.js";
import { withTx, type Tx } from "../../common/db/with-tx.js";
import type { RegistrationEmailTemplate } from "../../common/email/email.types.js";
import { notFound } from "../../common/guards/guard.utils.js";
import {
  assertCancellable,
  assertNotRegistered,
  assertQuotaAvailable,
  eventCancelled,
  eventEnded,
  initialRegistrationStatus,
  parseResponses,
  registrationClosed,
  registrationNotPending,
  selectionNotEnabled,
} from "./registrations.rules.js";

/** `EventSummary` + `cancellationReason` yang tertanam di pendaftaran (A-15..A-18). */
export interface RegistrationEventRecord {
  id: string;
  organizerId: string;
  organizerName: string;
  title: string;
  category: EventCategory | null;
  posterKey: string | null;
  location: string | null;
  eventDate: Date | null;
  registrationDeadline: Date | null;
  maxQuota: number | null;
  currentRegistered: number;
  requiresSelection: boolean;
  status: EventStatus;
  publishedAt: Date | null;
  cancellationReason: string | null;
}

/** Bentuk `StudentRegistration` (DESIGN_PLAN 3.8.3). */
export interface StudentRegistrationRecord {
  id: string;
  status: RegistrationStatus;
  registrationDate: Date;
  cancelledAt: Date | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, unknown>;
  event: RegistrationEventRecord;
}

export interface StudentRegistrationCounts {
  all: number;
  PENDING: number;
  REGISTERED: number;
  REJECTED: number;
  CANCELLED: number;
}

export interface StudentRegistrationPage {
  records: StudentRegistrationRecord[];
  counts: StudentRegistrationCounts;
}

export interface StudentProfileRecord {
  fullName: string;
  nim: string | null;
}

export interface RegistrationMutation {
  registration: StudentRegistrationRecord;
  email: {
    template: RegistrationEmailTemplate;
    /** Epoch detik `updated_at` untuk `jobId` idempoten (BACKEND 8.1). */
    occurredAt: number;
  };
}

/** Data mahasiswa yang boleh dilihat penyelenggara (A-31). */
export interface RegistrantStudentRecord {
  fullName: string;
  email: string;
  nim: string | null;
}

/** Bentuk `Registrant` (DESIGN_PLAN 3.8.3). */
export interface RegistrantRecord {
  id: string;
  /** Disimpan untuk antrean email; tidak pernah masuk DTO. */
  studentId: string;
  status: RegistrationStatus;
  registrationDate: Date;
  cancelledAt: Date | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, unknown>;
  student: RegistrantStudentRecord;
}

/** Ringkasan acara pada `meta.event` A-31. */
export interface RegistrantEventRecord {
  id: string;
  title: string;
  requiresSelection: boolean;
  maxQuota: number | null;
  currentRegistered: number;
  eventDate: Date | null;
  registrationDeadline: Date | null;
  status: EventStatus;
  dynamicFormSchema: DynamicFormField[];
}

export interface RegistrantPage {
  records: RegistrantRecord[];
  counts: StudentRegistrationCounts;
  event: RegistrantEventRecord;
}

/** Sumber data A-34: seluruh pendaftar (tanpa paginasi) + skema form acara. */
export interface RegistrantExportSource {
  event: RegistrantEventRecord;
  records: RegistrantRecord[];
}

export interface RegistrantMutation {
  registrant: RegistrantRecord;
  email: {
    template: RegistrationEmailTemplate;
    occurredAt: number;
  };
}

type QueryExecutor = Pick<Tx, "select">;

const REGISTRATION_COLUMNS = {
  id: eventRegistrations.id,
  status: eventRegistrations.status,
  registrationDate: eventRegistrations.registrationDate,
  cancelledAt: eventRegistrations.cancelledAt,
  decidedAt: eventRegistrations.decidedAt,
  decisionNote: eventRegistrations.decisionNote,
  dynamicFormResponses: eventRegistrations.dynamicFormResponses,
  eventId: events.id,
  organizerId: events.organizerId,
  organizerName: organizations.name,
  title: events.title,
  category: events.category,
  posterKey: events.posterKey,
  location: events.location,
  eventDate: events.eventDate,
  registrationDeadline: events.registrationDeadline,
  maxQuota: events.maxQuota,
  currentRegistered: events.currentRegistered,
  requiresSelection: events.requiresSelection,
  eventStatus: events.status,
  publishedAt: events.publishedAt,
  cancellationReason: events.cancellationReason,
};

type RegistrationRow = {
  id: string;
  status: RegistrationStatus;
  registrationDate: Date;
  cancelledAt: Date | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, unknown>;
  eventId: string;
  organizerId: string;
  organizerName: string;
  title: string;
  category: EventCategory | null;
  posterKey: string | null;
  location: string | null;
  eventDate: Date | null;
  registrationDeadline: Date | null;
  maxQuota: number | null;
  currentRegistered: number;
  requiresSelection: boolean;
  eventStatus: EventStatus;
  publishedAt: Date | null;
  cancellationReason: string | null;
};

/** Filter status A-16: `REGISTERED` mencakup `ATTENDED`. */
function statusFilter(status: StudentRegistrationFilter): SQL {
  if (status === "REGISTERED") {
    return inArray(eventRegistrations.status, ["REGISTERED", "ATTENDED"]);
  }

  return eq(eventRegistrations.status, status);
}

function registrationQuery(executor: QueryExecutor, registrationId: string) {
  return executor
    .select(REGISTRATION_COLUMNS)
    .from(eventRegistrations)
    .innerJoin(events, eq(eventRegistrations.eventId, events.id))
    .innerJoin(organizations, eq(events.organizerId, organizations.id))
    .where(eq(eventRegistrations.id, registrationId))
    .limit(1);
}

function toRecord(row: RegistrationRow): StudentRegistrationRecord {
  return {
    id: row.id,
    status: row.status,
    registrationDate: row.registrationDate,
    cancelledAt: row.cancelledAt,
    decidedAt: row.decidedAt,
    decisionNote: row.decisionNote,
    dynamicFormResponses: row.dynamicFormResponses,
    event: {
      id: row.eventId,
      organizerId: row.organizerId,
      organizerName: row.organizerName,
      title: row.title,
      category: row.category,
      posterKey: row.posterKey,
      location: row.location,
      eventDate: row.eventDate,
      registrationDeadline: row.registrationDeadline,
      maxQuota: row.maxQuota,
      currentRegistered: row.currentRegistered,
      requiresSelection: row.requiresSelection,
      status: row.eventStatus,
      publishedAt: row.publishedAt,
      cancellationReason: row.cancellationReason,
    },
  };
}

const REGISTRANT_COLUMNS = {
  id: eventRegistrations.id,
  studentId: eventRegistrations.studentId,
  status: eventRegistrations.status,
  registrationDate: eventRegistrations.registrationDate,
  cancelledAt: eventRegistrations.cancelledAt,
  decidedAt: eventRegistrations.decidedAt,
  decisionNote: eventRegistrations.decisionNote,
  dynamicFormResponses: eventRegistrations.dynamicFormResponses,
  studentFullName: students.fullName,
  studentEmail: students.email,
  studentNim: students.nim,
};

type RegistrantRow = {
  id: string;
  studentId: string;
  status: RegistrationStatus;
  registrationDate: Date;
  cancelledAt: Date | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, unknown>;
  studentFullName: string;
  studentEmail: string;
  studentNim: string | null;
};

const EVENT_SUMMARY_COLUMNS = {
  id: events.id,
  title: events.title,
  requiresSelection: events.requiresSelection,
  maxQuota: events.maxQuota,
  currentRegistered: events.currentRegistered,
  eventDate: events.eventDate,
  registrationDeadline: events.registrationDeadline,
  status: events.status,
  dynamicFormSchema: events.dynamicFormSchema,
};

/** `counts` A-16/A-31 dalam satu query `FILTER` (BACKEND 6.3). */
function countsSelection() {
  return {
    all: sql<number>`count(*)`.mapWith(Number),
    PENDING:
      sql<number>`count(*) FILTER (WHERE ${eventRegistrations.status} = 'PENDING')`.mapWith(
        Number,
      ),
    REGISTERED:
      sql<number>`count(*) FILTER (WHERE ${eventRegistrations.status} IN ('REGISTERED', 'ATTENDED'))`.mapWith(
        Number,
      ),
    REJECTED:
      sql<number>`count(*) FILTER (WHERE ${eventRegistrations.status} = 'REJECTED')`.mapWith(
        Number,
      ),
    CANCELLED:
      sql<number>`count(*) FILTER (WHERE ${eventRegistrations.status} = 'CANCELLED')`.mapWith(
        Number,
      ),
  };
}

function registrantQuery(
  executor: QueryExecutor,
  registrationId: string,
) {
  return executor
    .select(REGISTRANT_COLUMNS)
    .from(eventRegistrations)
    .innerJoin(students, eq(eventRegistrations.studentId, students.id))
    .where(eq(eventRegistrations.id, registrationId))
    .limit(1);
}

function toRegistrantRecord(row: RegistrantRow): RegistrantRecord {
  return {
    id: row.id,
    studentId: row.studentId,
    status: row.status,
    registrationDate: row.registrationDate,
    cancelledAt: row.cancelledAt,
    decidedAt: row.decidedAt,
    decisionNote: row.decisionNote,
    dynamicFormResponses: row.dynamicFormResponses,
    student: {
      fullName: row.studentFullName,
      email: row.studentEmail,
      nim: row.studentNim,
    },
  };
}

@Injectable()
export class RegistrationsRepository {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  /**
   * A-16: hanya pendaftaran milik pemanggil, urut `registration_date DESC`.
   * `counts` dihitung satu query `FILTER` (BACKEND 6.2).
   */
  async list(
    studentId: string,
    status: StudentRegistrationFilter | undefined,
    eventId: string | undefined,
    limit: number,
    offset: number,
  ): Promise<StudentRegistrationPage> {
    const where = and(
      eq(eventRegistrations.studentId, studentId),
      eventId ? eq(eventRegistrations.eventId, eventId) : undefined,
      status ? statusFilter(status) : undefined,
    );

    const [rows, countRows] = await Promise.all([
      this.connection.db
        .select(REGISTRATION_COLUMNS)
        .from(eventRegistrations)
        .innerJoin(events, eq(eventRegistrations.eventId, events.id))
        .innerJoin(organizations, eq(events.organizerId, organizations.id))
        .where(where)
        .orderBy(
          desc(eventRegistrations.registrationDate),
          desc(eventRegistrations.id),
        )
        .limit(limit)
        .offset(offset),
      this.connection.db
        .select(countsSelection())
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.studentId, studentId),
            eventId ? eq(eventRegistrations.eventId, eventId) : undefined,
          ),
        ),
    ]);

    return {
      records: rows.map(toRecord),
      counts: countRows[0] ?? {
        all: 0,
        PENDING: 0,
        REGISTERED: 0,
        REJECTED: 0,
        CANCELLED: 0,
      },
    };
  }

  /** A-17: pendaftaran milik mahasiswa lain dijawab `null` (D-14). */
  async findForStudent(
    studentId: string,
    registrationId: string,
  ): Promise<StudentRegistrationRecord | null> {
    const [row] = await this.connection.db
      .select(REGISTRATION_COLUMNS)
      .from(eventRegistrations)
      .innerJoin(events, eq(eventRegistrations.eventId, events.id))
      .innerJoin(organizations, eq(events.organizerId, organizations.id))
      .where(
        and(
          eq(eventRegistrations.id, registrationId),
          eq(eventRegistrations.studentId, studentId),
        ),
      )
      .limit(1);

    return row ? toRecord(row) : null;
  }

  async findStudentProfile(
    studentId: string,
  ): Promise<StudentProfileRecord | null> {
    const [row] = await this.connection.db
      .select({ fullName: students.fullName, nim: students.nim })
      .from(students)
      .where(and(eq(students.id, studentId), isNull(students.deletedAt)))
      .limit(1);

    return row ?? null;
  }

  /**
   * A-15: kunci `events` lalu `event_registrations` (urutan tetap, anti
   * deadlock). Urutan galat mengikuti BACKEND 6.2. Baris `CANCELLED`
   * dipulihkan, bukan disisipkan ulang (F-14 daftar ulang).
   */
  async register(
    studentId: string,
    eventId: string,
    responses: Record<string, unknown> | undefined,
    now: Date,
  ): Promise<RegistrationMutation> {
    return withTx(this.connection.db, async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(and(eq(events.id, eventId), isNull(events.deletedAt)))
        .for("update"); // KUNCI 1

      if (!event || event.status === "DRAFT") {
        throw notFound();
      }

      if (event.status === "CANCELLED") {
        throw eventCancelled();
      }

      if (!event.registrationDeadline || now >= event.registrationDeadline) {
        throw registrationClosed();
      }

      const [existing] = await tx
        .select()
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, eventId),
            eq(eventRegistrations.studentId, studentId),
          ),
        )
        .for("update"); // KUNCI 2

      assertNotRegistered(existing?.status);
      assertQuotaAvailable(event.currentRegistered, event.maxQuota);

      const parsed = parseResponses(event.dynamicFormSchema, responses);
      const status = initialRegistrationStatus(event.requiresSelection);
      const values = {
        status,
        dynamicFormResponses: parsed,
        registrationDate: now,
        cancelledAt: null,
        decisionNote: null,
        decidedAt: null,
      } as const;

      const [saved] = existing
        ? await tx
            .update(eventRegistrations)
            .set(values)
            .where(eq(eventRegistrations.id, existing.id))
            .returning({
              id: eventRegistrations.id,
              updatedAt: eventRegistrations.updatedAt,
            })
        : await tx
            .insert(eventRegistrations)
            .values({ eventId, studentId, ...values })
            .returning({
              id: eventRegistrations.id,
              updatedAt: eventRegistrations.updatedAt,
            });

      if (!saved) {
        throw new Error("event_registrations insert returned no row");
      }

      if (status === "REGISTERED") {
        await tx
          .update(events)
          .set({
            currentRegistered: sql`${events.currentRegistered} + 1`,
          })
          .where(eq(events.id, eventId));
      }

      const [row] = await registrationQuery(tx, saved.id);
      if (!row) {
        throw new Error("event_registrations could not be read back");
      }

      return {
        registration: toRecord(row),
        email: {
          template:
            status === "PENDING"
              ? "registration-submitted"
              : "registration-confirmed",
          occurredAt: Math.floor(saved.updatedAt.getTime() / 1000),
        },
      };
    });
  }

  /**
   * A-18: baca `event_id` tanpa kunci, lalu kunci `events` dan baca ulang
   * baris pendaftaran (BACKEND 6.2). `REGISTERED` mengembalikan satu kursi;
   * `PENDING` tidak mengubah kuota.
   */
  async cancel(
    studentId: string,
    registrationId: string,
    now: Date,
  ): Promise<RegistrationMutation> {
    return withTx(this.connection.db, async (tx) => {
      const [probe] = await tx
        .select({ eventId: eventRegistrations.eventId })
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.id, registrationId),
            eq(eventRegistrations.studentId, studentId),
          ),
        );

      if (!probe) {
        throw notFound();
      }

      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, probe.eventId))
        .for("update"); // KUNCI 1

      if (!event || event.deletedAt) {
        throw notFound();
      }

      const [registration] = await tx
        .select()
        .from(eventRegistrations)
        .where(eq(eventRegistrations.id, registrationId))
        .for("update"); // KUNCI 2 + baca ulang

      if (!registration) {
        throw notFound();
      }

      assertCancellable(
        registration.status,
        event.status,
        event.eventDate,
        now,
      );

      const [saved] = await tx
        .update(eventRegistrations)
        .set({ status: "CANCELLED", cancelledAt: now })
        .where(eq(eventRegistrations.id, registrationId))
        .returning({ updatedAt: eventRegistrations.updatedAt });

      if (!saved) {
        throw new Error("event_registrations update returned no row");
      }

      if (registration.status === "REGISTERED") {
        await tx
          .update(events)
          .set({
            currentRegistered: sql`${events.currentRegistered} - 1`,
          })
          .where(eq(events.id, event.id));
      }

      const [row] = await registrationQuery(tx, registrationId);
      if (!row) {
        throw new Error("event_registrations could not be read back");
      }

      return {
        registration: toRecord(row),
        email: {
          template: "registration-cancelled",
          occurredAt: Math.floor(saved.updatedAt.getTime() / 1000),
        },
      };
    });
  }

  /**
   * A-31: daftar pendaftar sebuah acara milik penyelenggara. Acara yang tidak
   * ada, terhapus, atau bukan milik pemanggil dijawab `404` (BACKEND 6.3).
   * `PENDING` diurutkan lebih dulu bila filter kosong atau `PENDING`.
   */
  async listRegistrants(
    organizerId: string,
    eventId: string,
    status: StudentRegistrationFilter | undefined,
    limit: number,
    offset: number,
  ): Promise<RegistrantPage> {
    const event = await this.findOwnedEventSummary(organizerId, eventId);
    const pendingFirst = status === undefined || status === "PENDING";

    const [rows, countRows] = await Promise.all([
      this.connection.db
        .select(REGISTRANT_COLUMNS)
        .from(eventRegistrations)
        .innerJoin(students, eq(eventRegistrations.studentId, students.id))
        .where(
          and(
            eq(eventRegistrations.eventId, eventId),
            status ? statusFilter(status) : undefined,
          ),
        )
        .orderBy(
          ...(pendingFirst
            ? [sql`(${eventRegistrations.status} = 'PENDING') DESC`]
            : []),
          desc(eventRegistrations.registrationDate),
          desc(eventRegistrations.id),
        )
        .limit(limit)
        .offset(offset),
      this.connection.db
        .select(countsSelection())
        .from(eventRegistrations)
        .where(eq(eventRegistrations.eventId, eventId)),
    ]);

    return {
      records: rows.map(toRegistrantRecord),
      counts: countRows[0] ?? {
        all: 0,
        PENDING: 0,
        REGISTERED: 0,
        REJECTED: 0,
        CANCELLED: 0,
      },
      event,
    };
  }

  /**
   * A-34: seluruh pendaftar sebuah acara milik penyelenggara, tanpa paginasi.
   * Urutan sama dengan A-31 (`PENDING` lebih dulu bila filter kosong atau
   * `PENDING`). Acara tidak ada, terhapus, atau bukan milik pemanggil
   * dijawab `404` (BACKEND 6.3).
   */
  async listForExport(
    organizerId: string,
    eventId: string,
    status: StudentRegistrationFilter | undefined,
  ): Promise<RegistrantExportSource> {
    const event = await this.findOwnedEventSummary(organizerId, eventId);
    const pendingFirst = status === undefined || status === "PENDING";

    const rows = await this.connection.db
      .select(REGISTRANT_COLUMNS)
      .from(eventRegistrations)
      .innerJoin(students, eq(eventRegistrations.studentId, students.id))
      .where(
        and(
          eq(eventRegistrations.eventId, eventId),
          status ? statusFilter(status) : undefined,
        ),
      )
      .orderBy(
        ...(pendingFirst
          ? [sql`(${eventRegistrations.status} = 'PENDING') DESC`]
          : []),
        desc(eventRegistrations.registrationDate),
        desc(eventRegistrations.id),
      );

    return { event, records: rows.map(toRegistrantRecord) };
  }

  /** A-32: `PENDING` menjadi `REGISTERED` dan memakai satu kursi. */
  async accept(
    organizerId: string,
    eventId: string,
    registrationId: string,
    now: Date,
  ): Promise<RegistrantMutation> {
    return this.decide(organizerId, eventId, registrationId, now, "accept", null);
  }

  /**
   * A-33: `PENDING` menjadi `REJECTED` (final) tanpa mengubah kuota.
   * `decision_note` diisi catatan penyelenggara bila ada.
   */
  async reject(
    organizerId: string,
    eventId: string,
    registrationId: string,
    note: string | null,
    now: Date,
  ): Promise<RegistrantMutation> {
    return this.decide(organizerId, eventId, registrationId, now, "reject", note);
  }

  private async findOwnedEventSummary(
    organizerId: string,
    eventId: string,
  ): Promise<RegistrantEventRecord> {
    const [event] = await this.connection.db
      .select(EVENT_SUMMARY_COLUMNS)
      .from(events)
      .where(
        and(
          eq(events.id, eventId),
          eq(events.organizerId, organizerId),
          isNull(events.deletedAt),
        ),
      )
      .limit(1);

    if (!event) {
      throw notFound();
    }

    return event;
  }

  /**
   * A-32/A-33: urutan galat `404` → `EVENT_CANCELLED` → `EVENT_ENDED` →
   * `SELECTION_NOT_ENABLED` → `REGISTRATION_NOT_PENDING` → `QUOTA_FULL`
   * (BACKEND 6.3). Kunci `events` lebih dulu, lalu baris pendaftaran.
   */
  private async decide(
    organizerId: string,
    eventId: string,
    registrationId: string,
    now: Date,
    decision: "accept" | "reject",
    note: string | null,
  ): Promise<RegistrantMutation> {
    return withTx(this.connection.db, async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(
          and(
            eq(events.id, eventId),
            eq(events.organizerId, organizerId),
            isNull(events.deletedAt),
          ),
        )
        .for("update"); // KUNCI 1

      if (!event || event.status === "DRAFT") {
        throw notFound();
      }

      if (event.status === "CANCELLED") {
        throw eventCancelled();
      }

      if (event.eventDate !== null && now >= event.eventDate) {
        throw eventEnded();
      }

      if (!event.requiresSelection) {
        throw selectionNotEnabled();
      }

      const [registration] = await tx
        .select()
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.id, registrationId),
            eq(eventRegistrations.eventId, eventId),
          ),
        )
        .for("update"); // KUNCI 2

      if (!registration) {
        throw notFound();
      }

      if (registration.status !== "PENDING") {
        throw registrationNotPending();
      }

      if (decision === "accept") {
        assertQuotaAvailable(event.currentRegistered, event.maxQuota);
      }

      const [saved] = await tx
        .update(eventRegistrations)
        .set(
          decision === "accept"
            ? { status: "REGISTERED", decidedAt: now, decisionNote: null }
            : { status: "REJECTED", decidedAt: now, decisionNote: note },
        )
        .where(eq(eventRegistrations.id, registrationId))
        .returning({ updatedAt: eventRegistrations.updatedAt });

      if (!saved) {
        throw new Error("event_registrations update returned no row");
      }

      if (decision === "accept") {
        await tx
          .update(events)
          .set({
            currentRegistered: sql`${events.currentRegistered} + 1`,
          })
          .where(eq(events.id, eventId));
      }

      const [row] = await registrantQuery(tx, registrationId);
      if (!row) {
        throw new Error("event_registrations could not be read back");
      }

      return {
        registrant: toRegistrantRecord(row),
        email: {
          template:
            decision === "accept"
              ? "registration-accepted"
              : "registration-rejected",
          occurredAt: Math.floor(saved.updatedAt.getTime() / 1000),
        },
      };
    });
  }
}
