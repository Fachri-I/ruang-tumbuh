import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type {
  PresignUploadRequest,
  UploadPurpose,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { organizerNotApproved } from "../../common/guards/guard.utils.js";
import { RateLimitService } from "../../common/redis/rate-limit.service.js";
import {
  fileTooLarge,
  fileTypeNotAllowed,
  StorageService,
  type PresignedUpload,
} from "./storage.service.js";
import { extensionForMime, UPLOAD_RULES } from "./upload-rules.js";

export const PRESIGN_RATE_LIMIT = 20;
export const PRESIGN_RATE_WINDOW_SECONDS = 10 * 60;

/**
 * Aturan A-22: daftar putih MIME dan ukuran dari `packages/shared`, poster
 * hanya untuk organisasi `APPROVED`, dan batas 20 presign per 10 menit per
 * akun (DESIGN_PLAN 3.8.1, S-24).
 */
@Injectable()
export class UploadsService {
  constructor(
    private readonly storage: StorageService,
    private readonly rateLimit: RateLimitService,
  ) {}

  async presign(
    account: AuthenticatedAccount,
    input: PresignUploadRequest,
  ): Promise<PresignedUpload> {
    const purpose: UploadPurpose = input.purpose;

    if (purpose === "POSTER" && account.verificationStatus !== "APPROVED") {
      throw organizerNotApproved();
    }

    await this.rateLimit.assertWithin(
      `uploads:presign:${account.id}`,
      PRESIGN_RATE_LIMIT,
      PRESIGN_RATE_WINDOW_SECONDS,
    );

    const rule = UPLOAD_RULES[purpose];

    if (!rule.mimeTypes.includes(input.mimeType)) {
      throw fileTypeNotAllowed();
    }

    if (input.sizeBytes <= 0 || input.sizeBytes > rule.maxBytes) {
      throw fileTooLarge();
    }

    // Skema bersama sudah memvalidasi MIME; pemeriksaan ini menjaga
    // `extensionForMime` tetap total bila aturan berubah.
    if (!extensionForMime(input.mimeType)) {
      throw fileTypeNotAllowed();
    }

    const objectKey = this.storage.buildObjectKey(
      purpose,
      account.id,
      input.mimeType,
      randomUUID(),
    );

    return this.storage.presignPut({
      bucket: rule.bucket,
      objectKey,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });
  }
}
