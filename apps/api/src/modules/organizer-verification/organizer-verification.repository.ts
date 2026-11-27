import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
} from "@ruang-tumbuh/db";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { DB, type DbConnection } from "../../common/db/db.module.js";
import { withTx, type Tx } from "../../common/db/with-tx.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { notFound } from "../../common/guards/guard.utils.js";
import { fileNotUploaded } from "../uploads/storage.service.js";

export type VerificationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "NEED_MORE_DOCS";

export interface VerificationDocumentRecord {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
  purgedAt: Date | null;
}

export interface VerificationSubmissionRecord {
  id: string;
  status: VerificationStatus;
  notes: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  documents: VerificationDocumentRecord[];
}

export interface VerificationOverviewRecord {
  verificationStatus: VerificationStatus;
  emailVerifiedAt: Date | null;
  /** Pengajuan terbaru lebih dulu. */
  submissions: VerificationSubmissionRecord[];
}

export interface SubmissionStateRecord {
  latestStatus: VerificationStatus | null;
}

export interface SubmitDocumentRecord {
  objectKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
}

/**
 * A-21: hanya `NOT_SUBMITTED` dan `NEED_MORE_DOCS` yang boleh mengajukan.
 * Urutan galat mengikuti BACKEND 6.6 (pending sebelum tidak dapat diajukan
 * ulang).
 */
export function assertSubmittable(
  status: VerificationStatus | null,
): void {
  if (status === "PENDING") {
    throw new DomainError(
      "VERIFICATION_ALREADY_PENDING",
      HttpStatus.CONFLICT,
      "Masih ada pengajuan verifikasi yang menunggu tinjauan.",
    );
  }

  if (status === "REJECTED" || status === "APPROVED") {
    throw new DomainError(
      "VERIFICATION_NOT_RESUBMITTABLE",
      HttpStatus.CONFLICT,
      "Pengajuan verifikasi dengan status ini tidak dapat diajukan ulang.",
    );
  }
}

type VerificationQuery = Pick<Tx, "select">;

function latestVerification(
  tx: VerificationQuery,
  organizationId: string,
) {
  return tx
    .select({
      id: organizationVerifications.id,
      status: organizationVerifications.status,
    })
    .from(organizationVerifications)
    .where(eq(organizationVerifications.organizationId, organizationId))
    .orderBy(
      desc(organizationVerifications.createdAt),
      desc(organizationVerifications.id),
    )
    .limit(1);
}

@Injectable()
export class OrganizerVerificationRepository {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  /**
   * A-20: seluruh pengajuan organisasi pemanggil beserta berkasnya. Semua
   * query dimulai dari `organizationId` akun sehingga organisasi lain tidak
   * dapat dibaca (S-09).
   */
  async findOverview(
    organizationId: string,
  ): Promise<VerificationOverviewRecord | null> {
    const [organization] = await this.connection.db
      .select({
        verificationStatus: organizations.verificationStatus,
        emailVerifiedAt: organizations.emailVerifiedAt,
      })
      .from(organizations)
      .where(
        and(
          eq(organizations.id, organizationId),
          isNull(organizations.deletedAt),
        ),
      )
      .limit(1);

    if (!organization) {
      return null;
    }

    const submissions = await this.connection.db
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

    const documents =
      submissions.length === 0
        ? []
        : await this.connection.db
            .select({
              id: organizationVerificationDocuments.id,
              verificationId:
                organizationVerificationDocuments.verificationId,
              originalFilename:
                organizationVerificationDocuments.originalFilename,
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

    return {
      verificationStatus: organization.verificationStatus,
      emailVerifiedAt: organization.emailVerifiedAt,
      submissions: submissions.map((submission) => ({
        ...submission,
        documents: documents
          .filter((document) => document.verificationId === submission.id)
          .map(({ verificationId: _verificationId, ...document }) => document),
      })),
    };
  }

  /**
   * Pemeriksaan awal A-21 di luar transaksi: organisasi ada dan status
   * pengajuan terakhir. Pemeriksaan otoritatif diulang di dalam transaksi.
   */
  async findSubmissionState(
    organizationId: string,
  ): Promise<SubmissionStateRecord | null> {
    const [organization] = await this.connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(
        and(
          eq(organizations.id, organizationId),
          isNull(organizations.deletedAt),
        ),
      )
      .limit(1);

    if (!organization) {
      return null;
    }

    const [latest] = await latestVerification(
      this.connection.db,
      organizationId,
    );

    return { latestStatus: latest?.status ?? null };
  }

  /**
   * A-21: satu transaksi membuat baris pengajuan baru, berkasnya, dan
   * mengubah status organisasi menjadi `PENDING`. Baris organisasi dikunci
   * `FOR UPDATE` agar dua pengajuan paralel terserialisasi; pagar terakhir
   * adalah indeks `uq_orgver_one_pending` (BACKEND 6.6, S-12).
   */
  async submit(
    organizationId: string,
    documents: readonly SubmitDocumentRecord[],
  ): Promise<VerificationSubmissionRecord> {
    return withTx(this.connection.db, async (tx) => {
      const [organization] = await tx
        .select({ id: organizations.id })
        .from(organizations)
        .where(
          and(
            eq(organizations.id, organizationId),
            isNull(organizations.deletedAt),
          ),
        )
        .for("update");

      if (!organization) {
        throw notFound();
      }

      const [latest] = await latestVerification(tx, organizationId);
      assertSubmittable(latest?.status ?? null);

      this.assertKeysUnused(documents);
      await this.assertKeysNeverUsed(tx, documents);

      const now = new Date();
      const [verification] = await tx
        .insert(organizationVerifications)
        .values({ organizationId, status: "PENDING" })
        .returning({
          id: organizationVerifications.id,
          status: organizationVerifications.status,
          notes: organizationVerifications.notes,
          createdAt: organizationVerifications.createdAt,
          reviewedAt: organizationVerifications.reviewedAt,
        });

      if (!verification) {
        throw new Error("organization_verifications insert returned no row");
      }

      const insertedDocuments = await tx
        .insert(organizationVerificationDocuments)
        .values(
          documents.map((document) => ({
            verificationId: verification.id,
            documentKey: document.objectKey,
            originalFilename: document.originalFilename,
            mimeType: document.mimeType,
            sizeBytes: document.sizeBytes,
          })),
        )
        .returning({
          id: organizationVerificationDocuments.id,
          originalFilename: organizationVerificationDocuments.originalFilename,
          mimeType: organizationVerificationDocuments.mimeType,
          sizeBytes: organizationVerificationDocuments.sizeBytes,
          createdAt: organizationVerificationDocuments.createdAt,
          purgedAt: organizationVerificationDocuments.purgedAt,
        });

      await tx
        .update(organizations)
        .set({ verificationStatus: "PENDING", updatedAt: now })
        .where(eq(organizations.id, organizationId));

      return { ...verification, documents: insertedDocuments };
    });
  }

  /** Satu berkas tidak boleh dirujuk dua kali dalam satu permintaan. */
  private assertKeysUnused(documents: readonly SubmitDocumentRecord[]): void {
    const seen = new Set<string>();

    documents.forEach((document, index) => {
      if (seen.has(document.objectKey)) {
        throw fileNotUploaded(`documents.${index}.objectKey`);
      }
      seen.add(document.objectKey);
    });
  }

  /**
   * `document_key` unik: berkas yang sudah tercatat pada pengajuan mana pun
   * tidak dapat dipakai lagi. Diperiksa eksplisit agar galat menjadi
   * `422 FILE_NOT_UPLOADED` pada indeks yang tepat, bukan `500`.
   */
  private async assertKeysNeverUsed(
    tx: Tx,
    documents: readonly SubmitDocumentRecord[],
  ): Promise<void> {
    const reused = await tx
      .select({ documentKey: organizationVerificationDocuments.documentKey })
      .from(organizationVerificationDocuments)
      .where(
        inArray(
          organizationVerificationDocuments.documentKey,
          documents.map((document) => document.objectKey),
        ),
      );

    if (reused.length === 0) {
      return;
    }

    const reusedKeys = new Set(reused.map((row) => row.documentKey));
    const index = documents.findIndex((document) =>
      reusedKeys.has(document.objectKey),
    );

    throw fileNotUploaded(`documents.${Math.max(index, 0)}.objectKey`);
  }
}
