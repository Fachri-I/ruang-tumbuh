import { randomUUID } from "node:crypto";
import {
  CreateBucketCommand,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import {
  createDb,
  events,
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestConfig } from "../../common/guards/__tests__/guard-test-utils.js";
import { createS3Client } from "../../modules/uploads/storage.module.js";
import { StorageService } from "../../modules/uploads/storage.service.js";
import { PurgeOrphanUploadsJob } from "../purge-orphan-uploads.job.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const TEST_S3_ENDPOINT = process.env.TEST_S3_ENDPOINT;
const integration =
  TEST_DATABASE_URL && TEST_S3_ENDPOINT ? describe : describe.skip;
const EMAIL_PREFIX = "it-w3-10-orphan-";
const HOUR_MS = 60 * 60 * 1000;

integration("purge-orphan-uploads (PostgreSQL + S3)", () => {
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
  let job: PurgeOrphanUploadsJob;
  let organizationId: string;
  const eventIds: string[] = [];
  const uploadedKeys: Array<{ bucket: "posters" | "legal"; key: string }> = [];

  const posterReferenced = `posters/${randomUUID()}/${randomUUID()}.jpg`;
  const posterDeletedEvent = `posters/${randomUUID()}/${randomUUID()}.jpg`;
  const posterOrphan = `posters/${randomUUID()}/${randomUUID()}.jpg`;
  const posterFresh = `posters/${randomUUID()}/${randomUUID()}.jpg`;
  const legalReferenced = `legal-documents/${randomUUID()}/${randomUUID()}.pdf`;
  const legalOrphan = `legal-documents/${randomUUID()}/${randomUUID()}.pdf`;

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 5);
    job = new PurgeOrphanUploadsJob(
      { db: connection.db, pool: connection.pool },
      storage,
    );

    await ensureBucket(config.s3BucketPosters);
    await ensureBucket(config.s3BucketLegal);

    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HIMTI Uji Berkas",
        verificationStatus: "PENDING",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: organizations.id });
    organizationId = organization!.id;

    const [verification] = await connection.db
      .insert(organizationVerifications)
      .values({ organizationId, status: "PENDING" })
      .returning({ id: organizationVerifications.id });

    await connection.db.insert(organizationVerificationDocuments).values({
      verificationId: verification!.id,
      documentKey: legalReferenced,
      originalFilename: "sk.pdf",
      mimeType: "application/pdf",
      sizeBytes: 128,
    });

    const [activeEvent] = await connection.db
      .insert(events)
      .values({
        organizerId: organizationId,
        title: "Acara dengan poster",
        posterKey: posterReferenced,
        status: "DRAFT",
      })
      .returning({ id: events.id });
    eventIds.push(activeEvent!.id);

    const [deletedEvent] = await connection.db
      .insert(events)
      .values({
        organizerId: organizationId,
        title: "Draf terhapus dengan poster",
        posterKey: posterDeletedEvent,
        status: "DRAFT",
        deletedAt: new Date(),
      })
      .returning({ id: events.id });
    eventIds.push(deletedEvent!.id);

    for (const key of [posterReferenced, posterDeletedEvent, posterOrphan, posterFresh]) {
      await putObject("posters", key, "image/jpeg");
    }
    for (const key of [legalReferenced, legalOrphan]) {
      await putObject("legal", key, "application/pdf");
    }
  });

  afterAll(async () => {
    for (const object of uploadedKeys) {
      await storage.deleteObject(object.bucket, object.key);
    }

    if (eventIds.length > 0) {
      await connection.db.delete(events).where(inArray(events.id, eventIds));
    }

    if (organizationId) {
      const verificationRows = await connection.db
        .select({ id: organizationVerifications.id })
        .from(organizationVerifications)
        .where(
          inArray(organizationVerifications.organizationId, [organizationId]),
        );

      if (verificationRows.length > 0) {
        const verificationIds = verificationRows.map((row) => row.id);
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

  async function putObject(
    bucket: "posters" | "legal",
    key: string,
    contentType: string,
  ): Promise<void> {
    await client.send(
      new PutObjectCommand({
        Bucket:
          bucket === "posters"
            ? config.s3BucketPosters
            : config.s3BucketLegal,
        Key: key,
        Body: Buffer.from(bucket === "posters" ? "jpeg-bytes" : "%PDF-1.4"),
        ContentType: contentType,
      }),
    );
    uploadedKeys.push({ bucket, key });
  }

  async function existingKeys(
    bucket: "posters" | "legal",
    prefix: string,
  ): Promise<Set<string>> {
    const objects = await storage.listObjects(bucket, prefix);
    return new Set(objects.map((object) => object.key));
  }

  it("tidak menghapus objek yang belum berumur 24 jam", async () => {
    const result = await job.run(new Date());

    expect(result.deleted).toBe(0);
    const posters = await existingKeys("posters", "posters/");
    const legal = await existingKeys("legal", "legal-documents/");
    for (const key of [
      posterReferenced,
      posterDeletedEvent,
      posterOrphan,
      posterFresh,
    ]) {
      expect(posters.has(key)).toBe(true);
    }
    for (const key of [legalReferenced, legalOrphan]) {
      expect(legal.has(key)).toBe(true);
    }
  });

  it("menghapus objek yatim dan mempertahankan objek yang dirujuk", async () => {
    const later = new Date(Date.now() + 25 * HOUR_MS);
    const result = await job.run(later);

    expect(result.deleted).toBeGreaterThanOrEqual(3);

    const posters = await existingKeys("posters", "posters/");
    const legal = await existingKeys("legal", "legal-documents/");

    expect(posters.has(posterReferenced)).toBe(true);
    expect(posters.has(posterDeletedEvent)).toBe(false);
    expect(posters.has(posterOrphan)).toBe(false);
    expect(posters.has(posterFresh)).toBe(false);

    expect(legal.has(legalReferenced)).toBe(true);
    expect(legal.has(legalOrphan)).toBe(false);
  });
});
