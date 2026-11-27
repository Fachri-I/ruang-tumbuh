import { Injectable, Logger } from "@nestjs/common";
import type { ExportRegistrantsQuery } from "@ruang-tumbuh/shared";
import type { Readable } from "node:stream";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { RateLimitService } from "../../common/redis/rate-limit.service.js";
import { RegistrationsRepository } from "../registrations/registrations.repository.js";
import {
  buildCsvStream,
  buildExportTable,
  buildXlsxStream,
  EXPORT_CONTENT_TYPES,
  exportFilename,
} from "./exports.formatter.js";

const EXPORT_RATE_LIMIT = 5;
const EXPORT_RATE_WINDOW_SECONDS = 60;

export interface RegistrantExportFile {
  filename: string;
  contentType: string;
  stream: Readable;
}

/**
 * A-34: ekspor pendaftar CSV/XLSX milik acara penyelenggara. Berkas dialirkan
 * langsung, tidak disimpan di server maupun cache (S-23, S-34).
 */
@Injectable()
export class ExportsService {
  private readonly logger = new Logger(ExportsService.name);

  constructor(
    private readonly registrations: RegistrationsRepository,
    private readonly rateLimit: RateLimitService,
  ) {}

  async exportRegistrants(
    account: AuthenticatedAccount,
    eventId: string,
    query: ExportRegistrantsQuery,
  ): Promise<RegistrantExportFile> {
    await this.rateLimit.assertWithin(
      `registrations:export:${account.id}`,
      EXPORT_RATE_LIMIT,
      EXPORT_RATE_WINDOW_SECONDS,
    );

    const { event, records } = await this.registrations.listForExport(
      account.id,
      eventId,
      query.status,
    );

    const table = buildExportTable(event, records);

    this.logger.log(
      `[registrants_export] accountId=${account.id} eventId=${eventId} format=${query.format} rows=${records.length}`,
    );

    return {
      filename: exportFilename(event.title, query.format, new Date()),
      contentType: EXPORT_CONTENT_TYPES[query.format],
      stream:
        query.format === "csv" ? buildCsvStream(table) : buildXlsxStream(table),
    };
  }
}
