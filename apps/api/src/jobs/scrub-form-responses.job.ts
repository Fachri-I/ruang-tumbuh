import { Inject, Injectable, Logger } from "@nestjs/common";
import { eventRegistrations, events } from "@ruang-tumbuh/db";
import { and, inArray, lt, sql } from "drizzle-orm";
import { DB, type DbConnection } from "../common/db/db.module.js";
import { FORM_RESPONSE_RETENTION_DAYS } from "./job.types.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ScrubFormResponsesResult {
  scrubbed: number;
}

/**
 * `scrub-form-responses` (security S-29, Bagian 6, D-22): kosongkan
 * `event_registrations.dynamic_form_responses` menjadi `{}` untuk acara yang
 * `event_date`-nya lebih tua dari 365 hari. Status dan tanggal pendaftaran
 * tidak diubah, dan baris tidak dihapus.
 */
@Injectable()
export class ScrubFormResponsesJob {
  private readonly logger = new Logger(ScrubFormResponsesJob.name);

  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  async run(now: Date = new Date()): Promise<ScrubFormResponsesResult> {
    const cutoff = new Date(
      now.getTime() - FORM_RESPONSE_RETENTION_DAYS * DAY_MS,
    );

    const expiredEventIds = this.connection.db
      .select({ id: events.id })
      .from(events)
      .where(lt(events.eventDate, cutoff));

    const scrubbed = await this.connection.db
      .update(eventRegistrations)
      .set({ dynamicFormResponses: {} })
      .where(
        and(
          inArray(eventRegistrations.eventId, expiredEventIds),
          sql`${eventRegistrations.dynamicFormResponses} <> '{}'::jsonb`,
        ),
      )
      .returning({ id: eventRegistrations.id });

    this.logger.log(
      `[scrub_form_responses] scrubbed=${scrubbed.length} cutoff=${cutoff.toISOString()}`,
    );

    return { scrubbed: scrubbed.length };
  }
}
