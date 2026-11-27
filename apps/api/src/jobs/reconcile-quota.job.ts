import { Inject, Injectable, Logger } from "@nestjs/common";
import { eventRegistrations, events } from "@ruang-tumbuh/db";
import { eq, isNull, sql } from "drizzle-orm";
import { DB, type DbConnection } from "../common/db/db.module.js";

export interface QuotaMismatch {
  eventId: string;
  expected: number;
  actual: number;
}

export interface ReconcileQuotaResult {
  checked: number;
  mismatches: QuotaMismatch[];
}

/**
 * `reconcile-quota` (BACKEND 8.4, S-12): bandingkan `events.current_registered`
 * dengan jumlah baris `REGISTERED`/`ATTENDED`. Selisih **hanya dilaporkan**
 * lewat log (dan alarm S-36), tidak pernah diperbaiki otomatis.
 */
@Injectable()
export class ReconcileQuotaJob {
  private readonly logger = new Logger(ReconcileQuotaJob.name);

  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  async run(): Promise<ReconcileQuotaResult> {
    const rows = await this.connection.db
      .select({
        eventId: events.id,
        expected: events.currentRegistered,
        actual: sql<number>`count(${eventRegistrations.id}) filter (where ${eventRegistrations.status} in ('REGISTERED', 'ATTENDED'))`.mapWith(
          Number,
        ),
      })
      .from(events)
      .leftJoin(eventRegistrations, eq(eventRegistrations.eventId, events.id))
      .where(isNull(events.deletedAt))
      .groupBy(events.id, events.currentRegistered);

    const mismatches: QuotaMismatch[] = [];

    for (const row of rows) {
      if (row.expected === row.actual) {
        continue;
      }

      mismatches.push({
        eventId: row.eventId,
        expected: row.expected,
        actual: row.actual,
      });
      this.logger.warn(
        `[reconcile_quota_mismatch] eventId=${row.eventId} expected=${row.expected} actual=${row.actual}`,
      );
    }

    this.logger.log(
      `[reconcile_quota] checked=${rows.length} mismatches=${mismatches.length}`,
    );

    return { checked: rows.length, mismatches };
  }
}
