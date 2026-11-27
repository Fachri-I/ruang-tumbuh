import { Inject, Injectable, Logger } from "@nestjs/common";
import { events, organizationVerificationDocuments } from "@ruang-tumbuh/db";
import { and, isNotNull, isNull } from "drizzle-orm";
import { DB, type DbConnection } from "../common/db/db.module.js";
import { StorageService } from "../modules/uploads/storage.service.js";
import type { UploadBucketKind } from "../modules/uploads/upload-rules.js";
import {
  LEGAL_DOCUMENT_OBJECT_PREFIX,
  ORPHAN_UPLOAD_MIN_AGE_HOURS,
  POSTER_OBJECT_PREFIX,
} from "./job.types.js";

export interface PurgeOrphanUploadsResult {
  scanned: number;
  deleted: number;
  failed: number;
}

interface BucketScan {
  bucket: UploadBucketKind;
  prefix: string;
  referenced: ReadonlySet<string>;
}

/**
 * `purge-orphan-uploads` (BACKEND 8.4, S-26): hapus objek `posters/` dan
 * `legal-documents/` yang lebih tua dari 24 jam dan tidak dirujuk
 * `events.poster_key` (acara tidak terhapus) atau
 * `organization_verification_documents.document_key`.
 *
 * Objek yang lebih baru dari 24 jam tidak disentuh agar unggahan presigned
 * yang belum disubmit tidak ikut terhapus.
 */
@Injectable()
export class PurgeOrphanUploadsJob {
  private readonly logger = new Logger(PurgeOrphanUploadsJob.name);

  constructor(
    @Inject(DB) private readonly connection: DbConnection,
    private readonly storage: StorageService,
  ) {}

  async run(now: Date = new Date()): Promise<PurgeOrphanUploadsResult> {
    const cutoff = new Date(
      now.getTime() - ORPHAN_UPLOAD_MIN_AGE_HOURS * 60 * 60 * 1000,
    );

    // Poster acara yang sudah dihapus lunak tidak lagi dianggap merujuk objek,
    // sehingga posternya ikut terjaring (BACKEND 8.4).
    const posterRows = await this.connection.db
      .select({ key: events.posterKey })
      .from(events)
      .where(and(isNull(events.deletedAt), isNotNull(events.posterKey)));

    const documentRows = await this.connection.db
      .select({ key: organizationVerificationDocuments.documentKey })
      .from(organizationVerificationDocuments);

    const scans: BucketScan[] = [
      {
        bucket: "posters",
        prefix: POSTER_OBJECT_PREFIX,
        referenced: new Set(
          posterRows
            .map((row) => row.key)
            .filter((key): key is string => key !== null),
        ),
      },
      {
        bucket: "legal",
        prefix: LEGAL_DOCUMENT_OBJECT_PREFIX,
        referenced: new Set(documentRows.map((row) => row.key)),
      },
    ];

    let scanned = 0;
    let deleted = 0;
    let failed = 0;

    for (const scan of scans) {
      const objects = await this.storage.listObjects(scan.bucket, scan.prefix);
      scanned += objects.length;

      for (const object of objects) {
        if (scan.referenced.has(object.key)) {
          continue;
        }

        if (
          !object.lastModified ||
          object.lastModified.getTime() >= cutoff.getTime()
        ) {
          continue;
        }

        const removed = await this.storage.deleteObject(
          scan.bucket,
          object.key,
        );

        if (removed) {
          deleted += 1;
        } else {
          failed += 1;
        }
      }
    }

    this.logger.log(
      `[purge_orphan_uploads] scanned=${scanned} deleted=${deleted} failed=${failed} cutoff=${cutoff.toISOString()}`,
    );

    return { scanned, deleted, failed };
  }
}
