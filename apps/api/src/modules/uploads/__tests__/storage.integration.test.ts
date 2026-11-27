import { randomUUID } from "node:crypto";
import { CreateBucketCommand } from "@aws-sdk/client-s3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestConfig } from "../../../common/guards/__tests__/guard-test-utils.js";
import { createS3Client } from "../storage.module.js";
import { StorageService } from "../storage.service.js";

const TEST_S3_ENDPOINT = process.env.TEST_S3_ENDPOINT;
const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";

const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

const integration = TEST_S3_ENDPOINT ? describe : describe.skip;

integration("StorageService dengan S3-compatible (A-22, A-21)", () => {
  const config = createTestConfig({
    s3Endpoint: TEST_S3_ENDPOINT as string,
    s3AccessKeyId: "minioadmin",
    s3SecretAccessKey: "minioadmin",
    s3Region: "us-east-1",
    s3BucketPosters: "ruang-tumbuh-posters",
    s3BucketLegal: "ruang-tumbuh-legal",
    uploadUrlTtlSeconds: 300,
  });
  const client = createS3Client(config);
  const storage = new StorageService(client, config);
  const uploadedKeys: string[] = [];

  beforeAll(async () => {
    for (const bucket of [config.s3BucketPosters, config.s3BucketLegal]) {
      await ensureBucket(bucket);
    }
  });

  async function ensureBucket(bucket: string): Promise<void> {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try {
        await client?.send(new CreateBucketCommand({ Bucket: bucket }));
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

  afterAll(async () => {
    for (const key of uploadedKeys) {
      await storage.deleteObject("posters", key);
    }
  });

  async function presignAndPut(
    mimeType: string,
    declaredSize: number,
    body: Uint8Array,
  ): Promise<string> {
    const objectKey = storage.buildObjectKey(
      "POSTER",
      ORGANIZATION_ID,
      mimeType,
      randomUUID(),
    );
    uploadedKeys.push(objectKey);

    const presigned = await storage.presignPut({
      bucket: "posters",
      objectKey,
      mimeType,
      sizeBytes: declaredSize,
    });

    const response = await fetch(presigned.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body,
    });

    if (response.status !== 200) {
      throw new Error(`PUT gagal ${response.status}: ${await response.text()}`);
    }
    return objectKey;
  }

  it("presign PUT berhasil, HEAD dan magic bytes lolos", async () => {
    const objectKey = await presignAndPut(
      "image/jpeg",
      JPEG_BYTES.byteLength,
      JPEG_BYTES,
    );

    await expect(
      storage.verifyUpload({
        purpose: "POSTER",
        objectKey,
        organizationId: ORGANIZATION_ID,
        mimeType: "image/jpeg",
        sizeBytes: JPEG_BYTES.byteLength,
      }),
    ).resolves.toBeUndefined();
  });

  it("menolak objek yang ukurannya tidak sama dengan yang ditandatangani", async () => {
    const objectKey = await presignAndPut(
      "image/jpeg",
      JPEG_BYTES.byteLength + 10,
      JPEG_BYTES,
    );

    await expect(
      storage.verifyUpload({
        purpose: "POSTER",
        objectKey,
        organizationId: ORGANIZATION_ID,
        mimeType: "image/jpeg",
        sizeBytes: JPEG_BYTES.byteLength + 10,
      }),
    ).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_TOO_LARGE" })],
    });
  });

  it("menghapus objek yang isinya bukan gambar JPEG", async () => {
    const objectKey = await presignAndPut(
      "image/jpeg",
      PNG_BYTES.byteLength,
      PNG_BYTES,
    );

    await expect(
      storage.verifyUpload({
        purpose: "POSTER",
        objectKey,
        organizationId: ORGANIZATION_ID,
        mimeType: "image/jpeg",
        sizeBytes: PNG_BYTES.byteLength,
      }),
    ).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_TYPE_NOT_ALLOWED" })],
    });

    await expect(
      storage.verifyUpload({
        purpose: "POSTER",
        objectKey,
        organizationId: ORGANIZATION_ID,
        mimeType: "image/jpeg",
        sizeBytes: PNG_BYTES.byteLength,
      }),
    ).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_NOT_UPLOADED" })],
    });
  });

  it("menolak key milik organisasi lain", async () => {
    await expect(
      storage.verifyUpload({
        purpose: "POSTER",
        objectKey: `posters/99999999-9999-4999-8999-999999999999/${randomUUID()}.jpg`,
        organizationId: ORGANIZATION_ID,
        mimeType: "image/jpeg",
        sizeBytes: JPEG_BYTES.byteLength,
      }),
    ).rejects.toMatchObject({
      details: [expect.objectContaining({ code: "FILE_NOT_UPLOADED" })],
    });
  });
});
