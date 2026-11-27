import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import {
  REQUIRE_EMAIL_VERIFIED_KEY,
  ROLES_KEY,
} from "../../../common/decorators/auth.decorators.js";
import type { PresignedUpload } from "../storage.service.js";
import { UploadsController } from "../uploads.controller.js";
import type { UploadsService } from "../uploads.service.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "11111111-1111-4111-8111-111111111111",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "hima@kampus.ac.id",
  displayName: "HIMA Teknik",
  emailVerified: true,
  verificationStatus: "APPROVED",
  hasSubmission: true,
  passwordChangedAt: null,
};

const PRESIGNED: PresignedUpload = {
  objectKey: `posters/${ACCOUNT.id}/uuid.jpg`,
  uploadUrl: "https://storage.local/objek?signature=abc",
  method: "PUT",
  headers: { "Content-Type": "image/jpeg" },
  expiresAt: "2026-11-08T01:00:00.000Z",
};

function createController() {
  const uploads = {
    presign: vi.fn(async () => PRESIGNED),
  } as unknown as UploadsService;

  return { controller: new UploadsController(uploads), uploads };
}

describe("UploadsController", () => {
  it("A-22 memvalidasi body dan meneruskan akun dari guard ke service", async () => {
    const { controller, uploads } = createController();

    const result = await controller.presign(
      {
        purpose: "POSTER",
        filename: "  poster.jpg ",
        mimeType: "image/jpeg",
        sizeBytes: 812_345,
      },
      ACCOUNT,
    );

    expect(uploads.presign).toHaveBeenCalledWith(ACCOUNT, {
      purpose: "POSTER",
      filename: "poster.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 812_345,
    });
    expect(result).toEqual(PRESIGNED);
  });

  it("menolak kunci asing, MIME terlarang, dan ukuran berlebih sebelum service", async () => {
    const { controller, uploads } = createController();

    expect(() =>
      controller.presign(
        {
          purpose: "POSTER",
          filename: "poster.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 812_345,
          bucket: "legal",
        },
        ACCOUNT,
      ),
    ).toThrow();

    expect(() =>
      controller.presign(
        {
          purpose: "POSTER",
          filename: "poster.svg",
          mimeType: "image/svg+xml",
          sizeBytes: 812_345,
        },
        ACCOUNT,
      ),
    ).toThrow();

    expect(() =>
      controller.presign(
        {
          purpose: "POSTER",
          filename: "poster.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 2 * 1024 * 1024 + 1,
        },
        ACCOUNT,
      ),
    ).toThrow();

    expect(uploads.presign).not.toHaveBeenCalled();
  });

  it("hanya ORGANIZER dengan email terverifikasi yang boleh memanggil", () => {
    const proto = UploadsController.prototype;

    expect(Reflect.getMetadata(ROLES_KEY, proto.presign)).toEqual([
      "ORGANIZER",
    ]);
    expect(Reflect.getMetadata(REQUIRE_EMAIL_VERIFIED_KEY, proto.presign)).toBe(
      true,
    );
  });
});
