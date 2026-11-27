import { randomUUID } from "node:crypto";
import {
  CreateBucketCommand,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import {
  createDb,
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestConfig } from "../../common/guards/__tests__/guard-test-utils.js";
import { AdminVerificationRepository } from "../../modules/organizer-verification/admin-verification.repository.js";
import { createS3Client } from "../../modules/uploads/storage.module.js";
import { StorageService } from "../../modules/uploads/storage.service.js";
import { PurgeVerificationDocumentsJob } from "../purge-verification-documents.job.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const TEST_S3_ENDPOINT = process.env.TEST_S3_ENDPOINT;
const integration =
  TEST_DATABASE_URL && TEST_S3_ENDPOINT ? describe : describe.skip;
const EMAIL_PREFIX = "it-w3-11-docs-";
const DAY_MS = 24 * 60 * 60 * 1000;

integration("purge-verification-documents (PostgreSQL + S3)", () => {
  const config = createTestConfig({
    s3Endpoint: TEST_S3_ENDPOINT as string,
    s3AccessKeyId: "minioadmin",
    s3SecretAccessKey: "minioadmin",
    s3Region: "us-east-1",
    s3BucketPosters: "ruang-tumbuh-posters",
    s3BucketLegal: "ruang-tumbuh-legal",
  });
  const client = createS3Client(config) as S3Client;
  const storage = new StorageService(client, config);

  let connection: ReturnType<typeof createDb>;
  let job: PurgeVerificationDocumentsJob;
  let repository: AdminVerificationRepository;

  const organizationIds: string[] = [];
  const verificationIds: string[] = [];
  const documentIds: string[] = [];
  const uploadedKeys: string[] = [];
  const now = new Date();

  let rejectedOld: { verificationId: string; documentId: string };

  const daysAgo = (days: number): Date =>
    new Date(now.getTime() - days * DAY_MS);

  const keys = {
    rejectedOld: legalKey(),
    rejectedFresh: legalKey(),
    approvedOld: legalKey(),
    approvedFresh: legalKey(),
    pending: legalKey(),
    needMoreFollowsFinal: legalKey(),
    finalApproved: legalKey(),
    needMoreNoFinal: legalKey(),
    orgDeletedOld: legalKey(),
    orgDeletedFresh: legalKey(),
  };

  function legalKey(): string {
    return `legal-documents/${randomUUID()}/${randomUUID()}.pdf`;
  }

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 5);
    job = new PurgeVerificationDocumentsJob(
      { db: connection.db, pool: connection.pool },
      storage,
    );
    repository = new AdminVerificationRepository({
      db: connection.db,
      pool: connection.pool,
    });

    await ensureBucket(config.s3BucketLegal);

    // Organisasi aktif: batas 90 hari (REJECTED) dan 365 hari (APPROVED).
    const activeOrgId = await createOrganization({});
    rejectedOld = await createDocument(
      activeOrgId,
      { status: "REJECTED", reviewedAt: daysAgo(91) },
      keys.rejectedOld,
    );
    await createDocument(
      activeOrgId,
      { status: "REJECTED", reviewedAt: daysAgo(89) },
      keys.rejectedFresh,
    );
    await createDocument(
      activeOrgId,
      { status: "APPROVED", reviewedAt: daysAgo(366) },
      keys.approvedOld,
    );
    await createDocument(
      activeOrgId,
      { status: "APPROVED", reviewedAt: daysAgo(364) },
      keys.approvedFresh,
    );
    await createDocument(activeOrgId, { status: "PENDING" }, keys.pending);

    // NEED_MORE_DOCS mengikuti keputusan final terbaru organisasi.
    const followedOrgId = await createOrganization({});
    await createDocument(
      followedOrgId,
      { status: "NEED_MORE_DOCS", reviewedAt: daysAgo(200) },
      keys.needMoreFollowsFinal,
    );
    await createDocument(
      followedOrgId,
      { status: "APPROVED", reviewedAt: daysAgo(366) },
      keys.finalApproved,
    );

    const noFinalOrgId = await createOrganization({});
    await createDocument(
      noFinalOrgId,
      { status: "NEED_MORE_DOCS", reviewedAt: daysAgo(400) },
      keys.needMoreNoFinal,
    );

    // Organisasi terhapus lunak: 30 hari setelah `deleted_at`.
    const deletedOldOrgId = await createOrganization({
      deletedAt: daysAgo(31),
    });
    await createDocument(
      deletedOldOrgId,
      { status: "PENDING" },
      keys.orgDeletedOld,
    );

    const deletedFreshOrgId = await createOrganization({
      deletedAt: daysAgo(29),
    });
    await createDocument(
      deletedFreshOrgId,
      { status: "PENDING" },
      keys.orgDeletedFresh,
    );

    for (const key of Object.values(keys)) {
      await putObject(key);
    }
  });

  afterAll(async () => {
    for (const key of uploadedKeys) {
      await storage.deleteObject("legal", key);
    }

    if (verificationIds.length > 0) {
      await connection.db
        .delete(organizationVerificationDocuments)
        .where(
          inArray(
            organizationVerificationDocuments.verificationId,
            verificationIds,
          ),
        );
      await connection.db
        .delete(organizationVerifications)
        .where(inArray(organizationVerifications.id, verificationIds));
    }

    if (organizationIds.length > 0) {
      await connection.db
        .delete(organizations)
        .where(inArray(organizations.id, organizationIds));
    }

    await connection.db
      .delete(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    await connection.pool.end();
  });

  async function ensureBucket(bucket: string): Promise<void> {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try {
        await client.send(new CreateBucketCommand({ Bucket: bucket }));
        return;
      } catch (error) {
        const message = String(error);
        if (/BucketAlreadyOwnedByYou|BucketAlreadyExists/.test(message)) {
          return;
        }
        if (attempt === 19) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  }

  async function putObject(key: string): Promise<void> {
    await client.send(
      new PutObjectCommand({
        Bucket: config.s3BucketLegal,
        Key: key,
        Body: Buffer.from("%PDF-1.4"),
        ContentType: "application/pdf",
      }),
    );
    uploadedKeys.push(key);
  }

  async function createOrganization(input: {
    deletedAt?: Date;
  }): Promise<string> {
    const [row] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HIMTI Uji Retensi",
        verificationStatus: "PENDING",
        emailVerifiedAt: new Date(),
        deletedAt: input.deletedAt ?? null,
      })
      .returning({ id: organizations.id });

    organizationIds.push(row!.id);
    return row!.id;
  }

  async function createDocument(
    organizationId: string,
    verification: {
      status: "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";
      reviewedAt?: Date;
    },
    documentKey: string,
  ): Promise<{ verificationId: string; documentId: string }> {
    const [verificationRow] = await connection.db
      .insert(organizationVerifications)
      .values({
        organizationId,
        status: verification.status,
        reviewedAt: verification.reviewedAt ?? null,
        notes:
          verification.status === "REJECTED" ||
          verification.status === "NEED_MORE_DOCS"
            ? "Berkas perlu diperbaiki."
            : null,
      })
      .returning({ id: organizationVerifications.id });

    verificationIds.push(verificationRow!.id);

    const [documentRow] = await connection.db
      .insert(organizationVerificationDocuments)
      .values({
        verificationId: verificationRow!.id,
        documentKey,
        originalFilename: "legalitas.pdf",
        mimeType: "application/pdf",
        sizeBytes: 128,
      })
      .returning({ id: organizationVerificationDocuments.id });

    documentIds.push(documentRow!.id);

    return {
      verificationId: verificationRow!.id,
      documentId: documentRow!.id,
    };
  }

  async function storedKeys(): Promise<Set<string>> {
    const objects = await storage.listObjects("legal", "legal-documents/");
    return new Set(objects.map((object) => object.key));
  }

  async function purgedAtByKey(): Promise<Map<string, Date | null>> {
    const rows = await connection.db
      .select({
        documentKey: organizationVerificationDocuments.documentKey,
        purgedAt: organizationVerificationDocuments.purgedAt,
      })
      .from(organizationVerificationDocuments)
      .where(inArray(organizationVerificationDocuments.id, documentIds));

    return new Map(rows.map((row) => [row.documentKey, row.purgedAt]));
  }

  it("menghapus objek sesuai retensi dan menandai purged_at tanpa menghapus baris", async () => {
    const result = await job.run(now);

    expect(result.purged).toBeGreaterThanOrEqual(5);
    expect(result.failed).toBe(0);

    const stored = await storedKeys();
    const purgedAt = await purgedAtByKey();

    const shouldPurge = [
      keys.rejectedOld,
      keys.approvedOld,
      keys.needMoreFollowsFinal,
      keys.finalApproved,
      keys.orgDeletedOld,
    ];
    const shouldKeep = [
      keys.rejectedFresh,
      keys.approvedFresh,
      keys.pending,
      keys.needMoreNoFinal,
      keys.orgDeletedFresh,
    ];

    for (const key of shouldPurge) {
      expect(stored.has(key)).toBe(false);
      expect(purgedAt.get(key)).toBeInstanceOf(Date);
    }

    for (const key of shouldKeep) {
      expect(stored.has(key)).toBe(true);
      expect(purgedAt.get(key)).toBeNull();
    }

    // Baris tetap ada: metadata masih dapat ditampilkan A-20/A-39.
    const rows = await connection.db
      .select({ id: organizationVerificationDocuments.id })
      .from(organizationVerificationDocuments)
      .where(inArray(organizationVerificationDocuments.id, documentIds));
    expect(rows).toHaveLength(documentIds.length);
  });

  it("membuat A-40 menjawab 404 untuk berkas yang sudah dipurge", async () => {
    const document = await repository.findDocumentForPreview(
      rejectedOld.verificationId,
      rejectedOld.documentId,
    );

    expect(document).not.toBeNull();
    expect(document!.purgedAt).not.toBeNull();
  });

  it("idempoten: menjalankan ulang tidak menghapus berkas yang tersisa", async () => {
    const result = await job.run(now);

    expect(result.purged).toBe(0);
    expect(result.failed).toBe(0);

    const stored = await storedKeys();
    expect(stored.has(keys.rejectedFresh)).toBe(true);
    expect(stored.has(keys.approvedFresh)).toBe(true);
    expect(stored.has(keys.pending)).toBe(true);
    expect(stored.has(keys.needMoreNoFinal)).toBe(true);
    expect(stored.has(keys.orgDeletedFresh)).toBe(true);
  });
});
