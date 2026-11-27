import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
} from "@ruang-tumbuh/db";
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { DB, type DbConnection } from "../common/db/db.module.js";
import { StorageService } from "../modules/uploads/storage.service.js";
import {
  APPROVED_DOCUMENT_RETENTION_DAYS,
  DELETED_ORGANIZATION_DOCUMENT_RETENTION_DAYS,
  REJECTED_DOCUMENT_RETENTION_DAYS,
} from "./job.types.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface PurgeVerificationDocumentsResult {
  scanned: number;
  purged: number;
  failed: number;
}

interface FinalDecision {
  status: "APPROVED" | "REJECTED";
  reviewedAt: Date;
}

interface DocumentRow {
  documentId: string;
  documentKey: string;
  organizationId: string;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";
  reviewedAt: Date | null;
  organizationDeletedAt: Date | null;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/**
 * Batas waktu penghapusan objek untuk satu berkas, atau `null` bila belum
 * waktunya (security Bagian 6, D-21):
 * - organisasi terhapus lunak: 30 hari setelah `deleted_at`;
 * - pengajuan `REJECTED`: 90 hari setelah `reviewed_at`;
 * - pengajuan `APPROVED`: 365 hari setelah `reviewed_at`;
 * - pengajuan `NEED_MORE_DOCS`: mengikuti keputusan final organisasi;
 * - pengajuan `PENDING`: belum dihapus.
 */
function purgeDeadline(
  row: DocumentRow,
  finalDecision: FinalDecision | undefined,
): Date | null {
  if (row.organizationDeletedAt) {
    return addDays(
      row.organizationDeletedAt,
      DELETED_ORGANIZATION_DOCUMENT_RETENTION_DAYS,
    );
  }

  if (row.verificationStatus === "NEED_MORE_DOCS") {
    if (!finalDecision) {
      return null;
    }
    return finalDecision.status === "REJECTED"
      ? addDays(finalDecision.reviewedAt, REJECTED_DOCUMENT_RETENTION_DAYS)
      : addDays(finalDecision.reviewedAt, APPROVED_DOCUMENT_RETENTION_DAYS);
  }

  if (!row.reviewedAt) {
    return null;
  }

  if (row.verificationStatus === "REJECTED") {
    return addDays(row.reviewedAt, REJECTED_DOCUMENT_RETENTION_DAYS);
  }

  if (row.verificationStatus === "APPROVED") {
    return addDays(row.reviewedAt, APPROVED_DOCUMENT_RETENTION_DAYS);
  }

  return null;
}

/**
 * `purge-verification-documents` (security S-29, Bagian 6, D-21): hapus objek
 * `legal-documents/` yang sudah melewati retensi, lalu tandai `purged_at`.
 * Baris, `notes`, dan `original_filename` tetap sehingga A-20/A-39 masih
 * menampilkan metadata dengan penanda `purged`, sedangkan A-40 menjawab `404`.
 */
@Injectable()
export class PurgeVerificationDocumentsJob {
  private readonly logger = new Logger(PurgeVerificationDocumentsJob.name);

  constructor(
    @Inject(DB) private readonly connection: DbConnection,
    private readonly storage: StorageService,
  ) {}

  async run(now: Date = new Date()): Promise<PurgeVerificationDocumentsResult> {
    const rows: DocumentRow[] = await this.connection.db
      .select({
        documentId: organizationVerificationDocuments.id,
        documentKey: organizationVerificationDocuments.documentKey,
        organizationId: organizations.id,
        verificationStatus: organizationVerifications.status,
        reviewedAt: organizationVerifications.reviewedAt,
        organizationDeletedAt: organizations.deletedAt,
      })
      .from(organizationVerificationDocuments)
      .innerJoin(
        organizationVerifications,
        eq(
          organizationVerificationDocuments.verificationId,
          organizationVerifications.id,
        ),
      )
      .innerJoin(
        organizations,
        eq(organizationVerifications.organizationId, organizations.id),
      )
      .where(isNull(organizationVerificationDocuments.purgedAt));

    // Keputusan final terbaru per organisasi, dipakai pengajuan
    // `NEED_MORE_DOCS` yang berkasnya digantikan pengajuan berikutnya.
    const decisionRows = await this.connection.db
      .select({
        organizationId: organizationVerifications.organizationId,
        status: organizationVerifications.status,
        reviewedAt: organizationVerifications.reviewedAt,
      })
      .from(organizationVerifications)
      .where(
        and(
          isNotNull(organizationVerifications.reviewedAt),
          inArray(organizationVerifications.status, ["APPROVED", "REJECTED"]),
        ),
      )
      .orderBy(
        desc(organizationVerifications.reviewedAt),
        desc(organizationVerifications.id),
      );

    const finalDecisions = new Map<string, FinalDecision>();
    for (const decision of decisionRows) {
      if (
        decision.reviewedAt &&
        (decision.status === "APPROVED" || decision.status === "REJECTED") &&
        !finalDecisions.has(decision.organizationId)
      ) {
        finalDecisions.set(decision.organizationId, {
          status: decision.status,
          reviewedAt: decision.reviewedAt,
        });
      }
    }

    let purged = 0;
    let failed = 0;
    const purgedDocumentIds: string[] = [];

    for (const row of rows) {
      const deadline = purgeDeadline(
        row,
        finalDecisions.get(row.organizationId),
      );

      if (!deadline || now.getTime() < deadline.getTime()) {
        continue;
      }

      const removed = await this.storage.deleteObject(
        "legal",
        row.documentKey,
      );

      if (removed) {
        purged += 1;
        purgedDocumentIds.push(row.documentId);
      } else {
        failed += 1;
      }
    }

    if (purgedDocumentIds.length > 0) {
      await this.connection.db
        .update(organizationVerificationDocuments)
        .set({ purgedAt: now })
        .where(
          inArray(organizationVerificationDocuments.id, purgedDocumentIds),
        );
    }

    this.logger.log(
      `[purge_verification_documents] scanned=${rows.length} purged=${purged} failed=${failed} now=${now.toISOString()}`,
    );

    return { scanned: rows.length, purged, failed };
  }
}
