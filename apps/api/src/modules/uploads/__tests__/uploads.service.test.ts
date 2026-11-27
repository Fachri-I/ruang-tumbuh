import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type { PresignedUpload, StorageService } from "../storage.service.js";
import {
  PRESIGN_RATE_LIMIT,
  PRESIGN_RATE_WINDOW_SECONDS,
  UploadsService,
} from "../uploads.service.js";

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";

const APPROVED_ACCOUNT: AuthenticatedAccount = {
  id: ORGANIZATION_ID,
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "hima@kampus.ac.id",
  displayName: "HIMA Teknik",
  emailVerified: true,
  verificationStatus: "APPROVED",
  hasSubmission: true,
  passwordChangedAt: null,
};

const PENDING_ACCOUNT: AuthenticatedAccount = {
  ...APPROVED_ACCOUNT,
  verificationStatus: "PENDING",
};

const PRESIGNED: PresignedUpload = {
  objectKey: `posters/${ORGANIZATION_ID}/uuid.jpg`,
  uploadUrl: "https://storage.local/posters/objek?signature=abc",
  method: "PUT",
  headers: { "Content-Type": "image/jpeg" },
  expiresAt: "2026-11-08T01:00:00.000Z",
};

function createService() {
  const storage = {
    buildObjectKey: vi.fn(
      (purpose: string, organizationId: string, mimeType: string, uuid: string) =>
        `${purpose === "POSTER" ? "posters" : "legal-documents"}/${organizationId}/${uuid}.${
          mimeType === "application/pdf" ? "pdf" : "jpg"
        }`,
    ),
    presignPut: vi.fn(async () => PRESIGNED),
  } as unknown as StorageService;

  const rateLimit = {
    assertWithin: vi.fn(async () => undefined),
  } as unknown as RateLimitService;

  return {
    service: new UploadsService(storage, rateLimit),
    storage,
    rateLimit,
  };
}

describe("UploadsService (A-22)", () => {
  it("membuat key berawalan folder organisasi dan menandatangani MIME serta ukuran", async () => {
    const { service, storage, rateLimit } = createService();

    const result = await service.presign(APPROVED_ACCOUNT, {
      purpose: "POSTER",
      filename: "poster.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 812_345,
    });

    expect(rateLimit.assertWithin).toHaveBeenCalledWith(
      `uploads:presign:${ORGANIZATION_ID}`,
      PRESIGN_RATE_LIMIT,
      PRESIGN_RATE_WINDOW_SECONDS,
    );
    expect(PRESIGN_RATE_LIMIT).toBe(20);
    expect(PRESIGN_RATE_WINDOW_SECONDS).toBe(600);

    const keyArguments = (
      storage.buildObjectKey as unknown as ReturnType<typeof vi.fn>
    ).mock.calls[0]!;
    expect(keyArguments[0]).toBe("POSTER");
    expect(keyArguments[1]).toBe(ORGANIZATION_ID);
    expect(keyArguments[2]).toBe("image/jpeg");
    expect(keyArguments[3]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );

    expect(storage.presignPut).toHaveBeenCalledWith({
      bucket: "posters",
      objectKey: expect.stringMatching(
        new RegExp(`^posters/${ORGANIZATION_ID}/[0-9a-f-]{36}\\.jpg$`),
      ),
      mimeType: "image/jpeg",
      sizeBytes: 812_345,
    });
    expect(result).toEqual(PRESIGNED);
  });

  it("menolak poster dari organisasi yang belum APPROVED dengan 403", async () => {
    const { service, storage, rateLimit } = createService();

    await expect(
      service.presign(PENDING_ACCOUNT, {
        purpose: "POSTER",
        filename: "poster.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 812_345,
      }),
    ).rejects.toMatchObject({
      code: "ORGANIZER_NOT_APPROVED",
      httpStatus: 403,
    });

    expect(rateLimit.assertWithin).not.toHaveBeenCalled();
    expect(storage.presignPut).not.toHaveBeenCalled();
  });

  it("mengizinkan dokumen legalitas sebelum organisasi disetujui", async () => {
    const { service, storage } = createService();

    await service.presign(PENDING_ACCOUNT, {
      purpose: "VERIFICATION_DOCUMENT",
      filename: "sk.pdf",
      mimeType: "application/pdf",
      sizeBytes: 482_113,
    });

    expect(storage.presignPut).toHaveBeenCalledWith(
      expect.objectContaining({
        bucket: "legal",
        mimeType: "application/pdf",
        sizeBytes: 482_113,
      }),
    );
  });

  it("menolak MIME di luar daftar putih dengan 422 FILE_TYPE_NOT_ALLOWED", async () => {
    const { service, storage } = createService();

    await expect(
      service.presign(APPROVED_ACCOUNT, {
        purpose: "POSTER",
        filename: "poster.svg",
        mimeType: "image/svg+xml",
        sizeBytes: 10_000,
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: [
        expect.objectContaining({
          field: "mimeType",
          code: "FILE_TYPE_NOT_ALLOWED",
        }),
      ],
    });

    expect(storage.presignPut).not.toHaveBeenCalled();
  });

  it("menolak ukuran nol atau melebihi batas dengan 422 FILE_TOO_LARGE", async () => {
    const { service, storage } = createService();

    await expect(
      service.presign(APPROVED_ACCOUNT, {
        purpose: "POSTER",
        filename: "poster.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 2 * 1024 * 1024 + 1,
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: [
        expect.objectContaining({
          field: "sizeBytes",
          code: "FILE_TOO_LARGE",
        }),
      ],
    });

    await expect(
      service.presign(APPROVED_ACCOUNT, {
        purpose: "POSTER",
        filename: "poster.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 0,
      }),
    ).rejects.toMatchObject({ httpStatus: 422 });

    expect(storage.presignPut).not.toHaveBeenCalled();
  });
});
