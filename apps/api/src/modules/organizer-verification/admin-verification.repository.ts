import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  admins,
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
} from "@ruang-tumbuh/db";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { DB, type DbConnection } from "../../common/db/db.module.js";
import { withTx, type Tx } from "../../common/db/with-tx.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { notFound } from "../../common/guards/guard.utils.js";
import type {
  VerificationStatus,
  VerificationSubmissionRecord,
} from "./organizer-verification.repository.js";

export interface AdminVerificationQueueRow {
  id: string;
  status: VerificationStatus;
  createdAt: Date;
  reviewedAt: Date | null;
  documentCount: number;
  organization: { id: string; name: string; email: string };
}

export interface AdminVerificationQueueResult {
  rows: AdminVerificationQueueRow[];
  totalItems: number;
  counts: Record<VerificationStatus, number>;
  overdueCount: number;
}

export interface AdminVerificationDetailRecord {
  verification: VerificationSubmissionRecord;
  reviewedBy: { id: string; fullName: string } | null;
  organization: {
    id: string;
    name: string;
    email: string;
    createdAt: Date;
    emailVerifiedAt: Date | null;
  };
  /** Pengajuan lain milik organisasi yang sama, terbaru lebih dulu. */
  history: VerificationSubmissionRecord[];
}

export interface PreviewDocumentRecord {
  documentKey: string;
  mimeType: string;
  originalFilename: string;
  purgedAt: Date | null;
}

export interface VerificationDecisionInput {
  verificationId: string;
  adminId: string;
  decision: "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";
  notes: string | null;
}

export interface VerificationDecisionResult {
  organizationId: string;
}

type VerificationQuery = Pick<Tx, "select">;

function emptyCounts(): Record<VerificationStatus, number> {
  return { PENDING: 0, APPROVED: 0, REJECTED: 0, NEED_MORE_DOCS: 0 };
}

/**
 * Memuat seluruh pengajuan organisasi beserta berkasnya. Dipakai A-39 untuk
 * memisahkan pengajuan yang sedang dibuka dan riwayat lainnya.
 */
async function loadSubmissions(
  db: VerificationQuery,
  organizationId: string,
): Promise<VerificationSubmissionRecord[]> {
  const submissions = await db
    .select({
      id: organizationVerifications.id,
      status: organizationVerifications.status,
      notes: organizationVerifications.notes,
      createdAt: organizationVerifications.createdAt,
      reviewedAt: organizationVerifications.reviewedAt,
    })
    .from(organizationVerifications)
    .where(eq(organizationVerifications.organizationId, organizationId))
    .orderBy(
      desc(organizationVerifications.createdAt),
      desc(organizationVerifications.id),
    );

  if (submissions.length === 0) {
    return [];
  }

  const documents = await db
    .select({
      id: organizationVerificationDocuments.id,
      verificationId: organizationVerificationDocuments.verificationId,
      originalFilename: organizationVerificationDocuments.originalFilename,
      mimeType: organizationVerificationDocuments.mimeType,
      sizeBytes: organizationVerificationDocuments.sizeBytes,
      createdAt: organizationVerificationDocuments.createdAt,
      purgedAt: organizationVerificationDocuments.purgedAt,
    })
    .from(organizationVerificationDocuments)
    .where(
      inArray(
        organizationVerificationDocuments.verificationId,
        submissions.map((submission) => submission.id),
      ),
    )
    .orderBy(
      asc(organizationVerificationDocuments.createdAt),
      asc(organizationVerificationDocuments.id),
    );

  return submissions.map((submission) => ({
    ...submission,
    documents: documents
      .filter((document) => document.verificationId === submission.id)
      .map(({ verificationId: _verificationId, ...document }) => document),
  }));
}

/**
 * A-38 sampai A-41: antrean, detail, pratinjau berkas, dan keputusan
 * verifikasi organisasi untuk Super Admin.
 */
@Injectable()
export class AdminVerificationRepository {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  /**
   * A-38: daftar pengajuan dengan filter status, paginasi, jumlah berkas,
   * `meta.counts` per status, dan `overdueCount`. Organisasi terhapus lunak
   * tidak dihitung (konsisten untuk daftar dan counts).
   */
  async listQueue(input: {
    status: VerificationStatus;
    limit: number;
    offset: number;
    overdueBefore: Date;
  }): Promise<AdminVerificationQueueResult> {
    const notDeleted = isNull(organizations.deletedAt);
    const statusFilter = eq(organizationVerifications.status, input.status);

    const [totalRow] = await this.connection.db
      .select({ total: sql<number>`count(*)::int` })
      .from(organizationVerifications)
      .innerJoin(
        organizations,
        eq(organizationVerifications.organizationId, organizations.id),
      )
      .where(and(notDeleted, statusFilter));

    const rows = await this.connection.db
      .select({
        id: organizationVerifications.id,
        status: organizationVerifications.status,
        createdAt: organizationVerifications.createdAt,
        reviewedAt: organizationVerifications.reviewedAt,
        organizationId: organizations.id,
        organizationName: organizations.name,
        organizationEmail: organizations.email,
      })
      .from(organizationVerifications)
      .innerJoin(
        organizations,
        eq(organizationVerifications.organizationId, organizations.id),
      )
      .where(and(notDeleted, statusFilter))
      .orderBy(
        ...(input.status === "PENDING"
          ? [
              asc(organizationVerifications.createdAt),
              asc(organizationVerifications.id),
            ]
          : [
              desc(organizationVerifications.reviewedAt),
              desc(organizationVerifications.id),
            ]),
      )
      .limit(input.limit)
      .offset(input.offset);

    const documentCounts =
      rows.length === 0
        ? []
        : await this.connection.db
            .select({
              verificationId: organizationVerificationDocuments.verificationId,
              total: sql<number>`count(*)::int`,
            })
            .from(organizationVerificationDocuments)
            .where(
              inArray(
                organizationVerificationDocuments.verificationId,
                rows.map((row) => row.id),
              ),
            )
            .groupBy(organizationVerificationDocuments.verificationId);

    const documentCountByVerification = new Map(
      documentCounts.map((row) => [row.verificationId, row.total]),
    );

    const countRows = await this.connection.db
      .select({
        status: organizationVerifications.status,
        total: sql<number>`count(*)::int`,
      })
      .from(organizationVerifications)
      .innerJoin(
        organizations,
        eq(organizationVerifications.organizationId, organizations.id),
      )
      .where(notDeleted)
      .groupBy(organizationVerifications.status);

    const counts = emptyCounts();
    countRows.forEach((row) => {
      counts[row.status] = row.total;
    });

    const [overdueRow] = await this.connection.db
      .select({ total: sql<number>`count(*)::int` })
      .from(organizationVerifications)
      .innerJoin(
        organizations,
        eq(organizationVerifications.organizationId, organizations.id),
      )
      .where(
        and(
          notDeleted,
          eq(organizationVerifications.status, "PENDING"),
          sql`${organizationVerifications.createdAt} < ${input.overdueBefore}`,
        ),
      );

    return {
      rows: rows.map((row) => ({
        id: row.id,
        status: row.status,
        createdAt: row.createdAt,
        reviewedAt: row.reviewedAt,
        documentCount: documentCountByVerification.get(row.id) ?? 0,
        organization: {
          id: row.organizationId,
          name: row.organizationName,
          email: row.organizationEmail,
        },
      })),
      totalItems: totalRow?.total ?? 0,
      counts,
      overdueCount: overdueRow?.total ?? 0,
    };
  }

  /** A-39: pengajuan + organisasi + admin peninjau + riwayat organisasi. */
  async findDetail(
    verificationId: string,
  ): Promise<AdminVerificationDetailRecord | null> {
    const [row] = await this.connection.db
      .select({
        id: organizationVerifications.id,
        organizationId: organizationVerifications.organizationId,
        status: organizationVerifications.status,
        notes: organizationVerifications.notes,
        createdAt: organizationVerifications.createdAt,
        reviewedAt: organizationVerifications.reviewedAt,
        reviewedById: admins.id,
        reviewedByName: admins.fullName,
        organizationName: organizations.name,
        organizationEmail: organizations.email,
        organizationCreatedAt: organizations.createdAt,
        organizationEmailVerifiedAt: organizations.emailVerifiedAt,
      })
      .from(organizationVerifications)
      .innerJoin(
        organizations,
        eq(organizationVerifications.organizationId, organizations.id),
      )
      .leftJoin(
        admins,
        eq(organizationVerifications.reviewedBy, admins.id),
      )
      .where(eq(organizationVerifications.id, verificationId))
      .limit(1);

    if (!row) {
      return null;
    }

    const submissions = await loadSubmissions(
      this.connection.db,
      row.organizationId,
    );
    const verification = submissions.find(
      (submission) => submission.id === row.id,
    );
    if (!verification) {
      return null;
    }

    return {
      verification,
      reviewedBy:
        row.reviewedById && row.reviewedByName
          ? { id: row.reviewedById, fullName: row.reviewedByName }
          : null,
      organization: {
        id: row.organizationId,
        name: row.organizationName,
        email: row.organizationEmail,
        createdAt: row.organizationCreatedAt,
        emailVerifiedAt: row.organizationEmailVerifiedAt,
      },
      history: submissions.filter((submission) => submission.id !== row.id),
    };
  }

  /**
   * A-40: berkas harus milik pengajuan pada jalur (cegah IDOR antar
   * pengajuan). Berkas yang sudah dipurge tetap ditemukan agar service dapat
   * menjawab `404` sesuai D-21.
   */
  async findDocumentForPreview(
    verificationId: string,
    documentId: string,
  ): Promise<PreviewDocumentRecord | null> {
    const [row] = await this.connection.db
      .select({
        documentKey: organizationVerificationDocuments.documentKey,
        mimeType: organizationVerificationDocuments.mimeType,
        originalFilename: organizationVerificationDocuments.originalFilename,
        purgedAt: organizationVerificationDocuments.purgedAt,
      })
      .from(organizationVerificationDocuments)
      .where(
        and(
          eq(organizationVerificationDocuments.id, documentId),
          eq(organizationVerificationDocuments.verificationId, verificationId),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  /**
   * A-41: kunci baris pengajuan `FOR UPDATE`, pastikan masih `PENDING`, lalu
   * ubah pengajuan dan status organisasi dalam satu transaksi. Email
   * diantrekan service setelah transaksi commit.
   */
  async decide(
    input: VerificationDecisionInput,
  ): Promise<VerificationDecisionResult> {
    const notes = input.notes?.trim() ?? null;

    if (input.decision !== "APPROVED" && !notes) {
      throw new DomainError(
        "VALIDATION_FAILED",
        HttpStatus.UNPROCESSABLE_ENTITY,
        "Validasi data permintaan gagal",
        [
          {
            field: "notes",
            code: "NOTES_REQUIRED",
            message: "Catatan wajib diisi untuk keputusan ini",
          },
        ],
      );
    }

    return withTx(this.connection.db, async (tx) => {
      const [verification] = await tx
        .select({
          id: organizationVerifications.id,
          organizationId: organizationVerifications.organizationId,
          status: organizationVerifications.status,
        })
        .from(organizationVerifications)
        .where(eq(organizationVerifications.id, input.verificationId))
        .for("update");

      if (!verification) {
        throw notFound();
      }

      if (verification.status !== "PENDING") {
        throw new DomainError(
          "VERIFICATION_ALREADY_DECIDED",
          HttpStatus.CONFLICT,
          "Pengajuan verifikasi ini sudah diputuskan admin lain.",
        );
      }

      const now = new Date();

      await tx
        .update(organizationVerifications)
        .set({
          status: input.decision,
          notes,
          reviewedBy: input.adminId,
          reviewedAt: now,
        })
        .where(eq(organizationVerifications.id, input.verificationId));

      await tx
        .update(organizations)
        .set({ verificationStatus: input.decision, updatedAt: now })
        .where(eq(organizations.id, verification.organizationId));

      return { organizationId: verification.organizationId };
    });
  }
}
