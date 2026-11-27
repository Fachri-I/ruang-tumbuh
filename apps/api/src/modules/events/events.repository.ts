import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  eventRegistrations,
  events,
  organizations,
  type NewEvent,
} from "@ruang-tumbuh/db";
import type {
  DynamicFormField,
  EventCategory,
  EventStatus,
  OrganizerEventTab,
  UpdateEventRequest,
} from "@ruang-tumbuh/shared";
import {
  and,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lte,
  sql,
  type SQL,
} from "drizzle-orm";
import { DB, type DbConnection } from "../../common/db/db.module.js";
import { withTx, type Tx } from "../../common/db/with-tx.js";
import { isDeepEqual } from "../../common/compare/deep-equal.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { notFound } from "../../common/guards/guard.utils.js";
import {
  assertCancellable,
  assertComplete,
  assertCrossFields,
  assertDeletable,
  assertEditable,
  assertPublishable,
  fieldLocked,
  formLocked,
  quotaBelowRegistered,
  toEventColumns,
} from "./events.rules.js";

export interface OrganizerEventRecord {
  id: string;
  organizerId: string;
  organizerName: string;
  title: string;
  category: EventCategory | null;
  location: string | null;
  description: string | null;
  posterKey: string | null;
  eventDate: Date | null;
  registrationDeadline: Date | null;
  maxQuota: number | null;
  currentRegistered: number;
  requiresSelection: boolean;
  dynamicFormSchema: DynamicFormField[];
  status: EventStatus;
  publishedAt: Date | null;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  pendingCount: number;
  hasRegistrations: boolean;
}

export interface OrganizerEventCounts {
  all: number;
  draft: number;
  open: number;
  closed: number;
  ended: number;
  cancelled: number;
}

/** Hitungan A-23 sesuai DESIGN_PLAN 3.8.3. */
export interface OrganizerDashboardCounts {
  totalEvents: number;
  openEvents: number;
  totalRegistered: number;
  pendingSelection: number;
}

export interface OrganizerDashboardRecord {
  counts: OrganizerDashboardCounts;
  recentEvents: OrganizerEventRecord[];
}

/** Kolom publik A-11; tidak memuat data internal organisasi. */
export interface PublicEventSummaryRecord {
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
}

/** Kolom publik A-12: ringkasan ditambah isi halaman detail. */
export interface PublicEventDetailRecord extends PublicEventSummaryRecord {
  description: string | null;
  dynamicFormSchema: DynamicFormField[];
  cancellationReason: string | null;
}

export interface PublicEventPage {
  records: PublicEventSummaryRecord[];
  totalItems: number;
}

export interface UpdateEventResult {
  event: OrganizerEventRecord;
  /** A-27 pada acara `PUBLISHED` mengubah katalog (BACKEND 6.7). */
  catalogChanged: boolean;
}

/** Penerima email A-29: hanya pendaftar `PENDING` dan `REGISTERED`. */
export interface EventCancellationRecipient {
  registrationId: string;
  studentId: string;
}

export interface EventCancellationResult {
  event: OrganizerEventRecord;
  recipients: EventCancellationRecipient[];
}

type QueryExecutor = Pick<Tx, "select">;

/**
 * Kolom `OrganizerEvent` + agregat pendaftaran. Subquery memakai
 * `idx_reg_event_status` (BACKEND 3.4).
 */
const EVENT_COLUMNS = {
  id: events.id,
  organizerId: events.organizerId,
  organizerName: organizations.name,
  title: events.title,
  category: events.category,
  location: events.location,
  description: events.description,
  posterKey: events.posterKey,
  eventDate: events.eventDate,
  registrationDeadline: events.registrationDeadline,
  maxQuota: events.maxQuota,
  currentRegistered: events.currentRegistered,
  requiresSelection: events.requiresSelection,
  dynamicFormSchema: events.dynamicFormSchema,
  status: events.status,
  publishedAt: events.publishedAt,
  cancellationReason: events.cancellationReason,
  cancelledAt: events.cancelledAt,
  createdAt: events.createdAt,
  updatedAt: events.updatedAt,
  pendingCount:
    sql<number>`(SELECT count(*) FROM ${eventRegistrations} r WHERE r.event_id = ${events.id} AND r.status = 'PENDING')`.mapWith(
      Number,
    ),
  hasRegistrations: sql<boolean>`EXISTS (SELECT 1 FROM ${eventRegistrations} r WHERE r.event_id = ${events.id})`,
};

/**
 * Kolom `EventSummary` (A-11). Sengaja tanpa `description`,
 * `dynamicFormSchema`, `organizer_id`, dan kolom internal lain.
 */
const PUBLIC_SUMMARY_COLUMNS = {
  id: events.id,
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
  status: events.status,
  publishedAt: events.publishedAt,
};

/** Kolom `EventDetail` (A-12) = ringkasan + Markdown + skema form + alasan batal. */
const PUBLIC_DETAIL_COLUMNS = {
  ...PUBLIC_SUMMARY_COLUMNS,
  description: events.description,
  dynamicFormSchema: events.dynamicFormSchema,
  cancellationReason: events.cancellationReason,
};

/** A-12: hanya acara yang sudah pernah terbit yang boleh dibaca publik. */
const PUBLIC_VISIBLE_STATUSES = ["PUBLISHED", "CANCELLED"] as const;

function catalogWhere(): SQL {
  return and(
    eq(events.status, "PUBLISHED"),
    isNull(events.deletedAt),
    gt(events.registrationDeadline, sql`now()`),
  )!;
}

function ownedWhere(organizationId: string, eventId: string): SQL {
  return and(
    eq(events.id, eventId),
    eq(events.organizerId, organizationId),
    isNull(events.deletedAt),
  )!;
}

function eventRecordQuery(
  executor: QueryExecutor,
  organizationId: string,
  eventId: string,
) {
  return executor
    .select(EVENT_COLUMNS)
    .from(events)
    .innerJoin(organizations, eq(events.organizerId, organizations.id))
    .where(ownedWhere(organizationId, eventId))
    .limit(1);
}

/**
 * Klausa filter tab yang sama dengan hitungan `BACKEND` 3.4 dan
 * `tabCondition` di `packages/shared`.
 */
function tabFilter(tab: OrganizerEventTab): SQL {
  switch (tab) {
    case "draft":
      return eq(events.status, "DRAFT");
    case "open":
      return and(
        eq(events.status, "PUBLISHED"),
        gt(events.registrationDeadline, sql`now()`),
      )!;
    case "closed":
      return and(
        eq(events.status, "PUBLISHED"),
        lte(events.registrationDeadline, sql`now()`),
        gt(events.eventDate, sql`now()`),
      )!;
    case "ended":
      return and(
        eq(events.status, "PUBLISHED"),
        lte(events.eventDate, sql`now()`),
      )!;
    case "cancelled":
      return eq(events.status, "CANCELLED");
  }
}

@Injectable()
export class EventsRepository {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  /**
   * A-11: katalog publik. Hanya `PUBLISHED`, belum dihapus, dan batas
   * pendaftaran masih di masa depan; urut `published_at DESC, id DESC`
   * memakai `idx_events_catalog` (BACKEND 3.4).
   */
  async listPublic(limit: number, offset: number): Promise<PublicEventPage> {
    const where = catalogWhere();

    const [records, totals] = await Promise.all([
      this.connection.db
        .select(PUBLIC_SUMMARY_COLUMNS)
        .from(events)
        .innerJoin(organizations, eq(events.organizerId, organizations.id))
        .where(where)
        .orderBy(desc(events.publishedAt), desc(events.id))
        .limit(limit)
        .offset(offset),
      this.connection.db.select({ total: count() }).from(events).where(where),
    ]);

    return {
      records,
      totalItems: Number(totals[0]?.total ?? 0),
    };
  }

  /**
   * A-12: detail publik untuk `PUBLISHED` dan `CANCELLED`. `DRAFT`, acara
   * terhapus, dan ID tidak dikenal menghasilkan `null` (dipetakan ke 404).
   */
  async findPublic(eventId: string): Promise<PublicEventDetailRecord | null> {
    const [record] = await this.connection.db
      .select(PUBLIC_DETAIL_COLUMNS)
      .from(events)
      .innerJoin(organizations, eq(events.organizerId, organizations.id))
      .where(
        and(
          eq(events.id, eventId),
          isNull(events.deletedAt),
          inArray(events.status, [...PUBLIC_VISIBLE_STATUSES]),
        ),
      )
      .limit(1);

    return record ?? null;
  }

  /** A-24: acara milik pemanggil, urut `updated_at DESC`. */
  async list(
    organizationId: string,
    tab: OrganizerEventTab | undefined,
    limit: number,
    offset: number,
  ): Promise<OrganizerEventRecord[]> {
    return this.connection.db
      .select(EVENT_COLUMNS)
      .from(events)
      .innerJoin(organizations, eq(events.organizerId, organizations.id))
      .where(
        and(
          eq(events.organizerId, organizationId),
          isNull(events.deletedAt),
          tab ? tabFilter(tab) : undefined,
        ),
      )
      .orderBy(desc(events.updatedAt), desc(events.id))
      .limit(limit)
      .offset(offset);
  }

  /** A-24: hitungan semua tab dalam satu query `FILTER`. */
  async counts(organizationId: string): Promise<OrganizerEventCounts> {
    const [row] = await this.connection.db
      .select({
        all: sql<number>`count(*)`.mapWith(Number),
        draft:
          sql<number>`count(*) FILTER (WHERE ${events.status} = 'DRAFT')`.mapWith(
            Number,
          ),
        open: sql<number>`count(*) FILTER (WHERE ${events.status} = 'PUBLISHED' AND now() < ${events.registrationDeadline})`.mapWith(
          Number,
        ),
        closed:
          sql<number>`count(*) FILTER (WHERE ${events.status} = 'PUBLISHED' AND now() >= ${events.registrationDeadline} AND now() < ${events.eventDate})`.mapWith(
            Number,
          ),
        ended:
          sql<number>`count(*) FILTER (WHERE ${events.status} = 'PUBLISHED' AND now() >= ${events.eventDate})`.mapWith(
            Number,
          ),
        cancelled:
          sql<number>`count(*) FILTER (WHERE ${events.status} = 'CANCELLED')`.mapWith(
            Number,
          ),
      })
      .from(events)
      .where(
        and(eq(events.organizerId, organizationId), isNull(events.deletedAt)),
      );

    return (
      row ?? {
        all: 0,
        draft: 0,
        open: 0,
        closed: 0,
        ended: 0,
        cancelled: 0,
      }
    );
  }

  /**
   * A-23: hitungan dasbor dan 5 acara terbaru. `openEvents` memakai definisi
   * yang sama dengan tab A-24 (`PUBLISHED` dan sebelum tenggat, termasuk
   * `QUOTA_FULL`), `totalRegistered` menjumlahkan `current_registered`, dan
   * `pendingSelection` hanya menghitung `PENDING` pada acara `PUBLISHED`
   * yang belum `ENDED`.
   */
  async dashboard(organizationId: string): Promise<OrganizerDashboardRecord> {
    const [countRows, pendingRows, recentEvents] = await Promise.all([
      this.connection.db
        .select({
          totalEvents: sql<number>`count(*)`.mapWith(Number),
          openEvents:
            sql<number>`count(*) FILTER (WHERE ${events.status} = 'PUBLISHED' AND now() < ${events.registrationDeadline})`.mapWith(
              Number,
            ),
          totalRegistered:
            sql<number>`coalesce(sum(${events.currentRegistered}), 0)`.mapWith(
              Number,
            ),
        })
        .from(events)
        .where(
          and(eq(events.organizerId, organizationId), isNull(events.deletedAt)),
        ),
      this.connection.db
        .select({
          pendingSelection: sql<number>`count(*)`.mapWith(Number),
        })
        .from(eventRegistrations)
        .innerJoin(events, eq(eventRegistrations.eventId, events.id))
        .where(
          and(
            eq(events.organizerId, organizationId),
            isNull(events.deletedAt),
            eq(events.status, "PUBLISHED"),
            gt(events.eventDate, sql`now()`),
            eq(eventRegistrations.status, "PENDING"),
          ),
        ),
      this.connection.db
        .select(EVENT_COLUMNS)
        .from(events)
        .innerJoin(organizations, eq(events.organizerId, organizations.id))
        .where(
          and(eq(events.organizerId, organizationId), isNull(events.deletedAt)),
        )
        .orderBy(desc(events.updatedAt), desc(events.id))
        .limit(5),
    ]);

    const counts = countRows[0];

    return {
      counts: {
        totalEvents: counts?.totalEvents ?? 0,
        openEvents: counts?.openEvents ?? 0,
        totalRegistered: counts?.totalRegistered ?? 0,
        pendingSelection: pendingRows[0]?.pendingSelection ?? 0,
      },
      recentEvents,
    };
  }

  /** A-26: `null` untuk acara yang tidak ada atau bukan milik pemanggil. */
  async findOwned(
    organizationId: string,
    eventId: string,
  ): Promise<OrganizerEventRecord | null> {
    const [record] = await eventRecordQuery(
      this.connection.db,
      organizationId,
      eventId,
    );
    return record ?? null;
  }

  /** A-25: `organizer_id` selalu dari akun pemanggil, tidak pernah dari body. */
  async create(
    organizationId: string,
    values: Omit<NewEvent, "organizerId">,
  ): Promise<OrganizerEventRecord> {
    return withTx(this.connection.db, async (tx) => {
      const [created] = await tx
        .insert(events)
        .values({ ...values, organizerId: organizationId })
        .returning({ id: events.id });

      if (!created) {
        throw new Error("events insert returned no row");
      }

      const [record] = await eventRecordQuery(tx, organizationId, created.id);
      if (!record) {
        throw new Error("events insert could not be read back");
      }

      return record;
    });
  }

  /**
   * A-27: kunci baris acara, evaluasi aturan per status, lalu `UPDATE` parsial.
   * Urutan galat mengikuti BACKEND 6.4.
   */
  async update(
    organizationId: string,
    eventId: string,
    patch: UpdateEventRequest,
    now: Date,
  ): Promise<UpdateEventResult> {
    return withTx(this.connection.db, async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(ownedWhere(organizationId, eventId))
        .for("update");

      if (!event) {
        throw notFound();
      }

      assertEditable(event, now);

      if (event.status === "PUBLISHED") {
        if (
          patch.requiresSelection !== undefined &&
          patch.requiresSelection !== event.requiresSelection
        ) {
          throw fieldLocked();
        }

        if (
          patch.maxQuota !== undefined &&
          patch.maxQuota !== null &&
          patch.maxQuota < event.currentRegistered
        ) {
          throw quotaBelowRegistered();
        }

        if (
          patch.dynamicFormSchema !== undefined &&
          !isDeepEqual(patch.dynamicFormSchema, event.dynamicFormSchema)
        ) {
          const [registrations] = await tx
            .select({ total: count() })
            .from(eventRegistrations)
            .where(eq(eventRegistrations.eventId, eventId));

          if (Number(registrations?.total ?? 0) > 0) {
            throw formLocked();
          }
        }
      }

      const merged = { ...event, ...patch };
      assertCrossFields(merged, patch, now);

      if (event.status === "PUBLISHED") {
        assertComplete(merged);
      }

      await tx
        .update(events)
        .set({ ...toEventColumns(patch), updatedAt: now })
        .where(eq(events.id, eventId));

      const [record] = await eventRecordQuery(tx, organizationId, eventId);
      if (!record) {
        throw notFound();
      }

      return {
        event: record,
        catalogChanged: event.status === "PUBLISHED",
      };
    });
  }

  /** A-28: hanya draf, semua field wajib dan tanggal divalidasi. */
  async publish(
    organizationId: string,
    eventId: string,
    now: Date,
  ): Promise<OrganizerEventRecord> {
    return withTx(this.connection.db, async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(ownedWhere(organizationId, eventId))
        .for("update");

      if (!event) {
        throw notFound();
      }

      if (event.status !== "DRAFT") {
        throw new DomainError(
          "EVENT_NOT_EDITABLE",
          HttpStatus.CONFLICT,
          "Hanya draf yang dapat diterbitkan.",
        );
      }

      assertPublishable(event, now);

      await tx
        .update(events)
        .set({ status: "PUBLISHED", publishedAt: now, updatedAt: now })
        .where(eq(events.id, eventId));

      const [record] = await eventRecordQuery(tx, organizationId, eventId);
      if (!record) {
        throw notFound();
      }

      return record;
    });
  }

  /**
   * A-29: batal acara. Hanya `PUBLISHED` dan belum `ENDED`; baris pendaftaran
   * dan `current_registered` tidak diubah. Penerima email dibaca di dalam
   * transaksi yang sama agar konsisten dengan status acara.
   */
  async cancel(
    organizationId: string,
    eventId: string,
    reason: string,
    now: Date,
  ): Promise<EventCancellationResult> {
    return withTx(this.connection.db, async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(ownedWhere(organizationId, eventId))
        .for("update");

      if (!event) {
        throw notFound();
      }

      assertCancellable(event, now);

      await tx
        .update(events)
        .set({
          status: "CANCELLED",
          cancellationReason: reason,
          cancelledAt: now,
          updatedAt: now,
        })
        .where(eq(events.id, eventId));

      const recipients = await tx
        .select({
          registrationId: eventRegistrations.id,
          studentId: eventRegistrations.studentId,
        })
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, eventId),
            inArray(eventRegistrations.status, ["PENDING", "REGISTERED"]),
          ),
        );

      const [record] = await eventRecordQuery(tx, organizationId, eventId);
      if (!record) {
        throw notFound();
      }

      return { event: record, recipients };
    });
  }

  /** A-30: soft delete hanya `DRAFT`; `chk_draft_delete` pagar terakhir. */
  async remove(
    organizationId: string,
    eventId: string,
    now: Date,
  ): Promise<void> {
    await withTx(this.connection.db, async (tx) => {
      const [event] = await tx
        .select({ id: events.id, status: events.status })
        .from(events)
        .where(ownedWhere(organizationId, eventId))
        .for("update");

      if (!event) {
        throw notFound();
      }

      assertDeletable(event.status);

      await tx
        .update(events)
        .set({ deletedAt: now, updatedAt: now })
        .where(eq(events.id, eventId));
    });
  }
}
