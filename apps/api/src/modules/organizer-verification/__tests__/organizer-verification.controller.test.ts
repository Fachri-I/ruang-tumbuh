import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import {
  REQUIRE_EMAIL_VERIFIED_KEY,
  ROLES_KEY,
} from "../../../common/decorators/auth.decorators.js";
import { OrganizerVerificationController } from "../organizer-verification.controller.js";
import type { OrganizerVerificationService } from "../organizer-verification.service.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "11111111-1111-4111-8111-111111111111",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "himti@walisongo.ac.id",
  displayName: "HIMTI UIN Walisongo",
  emailVerified: true,
  verificationStatus: "PENDING",
  hasSubmission: false,
  passwordChangedAt: null,
};

const DOCUMENT = {
  objectKey: `legal-documents/${ACCOUNT.id}/22222222-2222-4222-8222-222222222222.pdf`,
  originalFilename: "sk-kepengurusan.pdf",
  mimeType: "application/pdf",
  sizeBytes: 482_113,
};

function createController() {
  const verifications = {
    overview: vi.fn(async () => ({ verificationState: "NOT_SUBMITTED" })),
    submit: vi.fn(async () => ({ id: "submission" })),
  } as unknown as OrganizerVerificationService;

  return {
    controller: new OrganizerVerificationController(verifications),
    verifications,
  };
}

describe("OrganizerVerificationController", () => {
  it("A-20 meneruskan akun dari guard ke service", async () => {
    const { controller, verifications } = createController();

    await controller.overview(ACCOUNT);

    expect(verifications.overview).toHaveBeenCalledWith(ACCOUNT);
  });

  it("A-21 memvalidasi body dan meneruskan akun", async () => {
    const { controller, verifications } = createController();

    await controller.submit(
      { documents: [{ ...DOCUMENT, originalFilename: "  sk.pdf  " }] },
      ACCOUNT,
    );

    expect(verifications.submit).toHaveBeenCalledWith(ACCOUNT, {
      documents: [{ ...DOCUMENT, originalFilename: "sk.pdf" }],
    });
  });

  it("menolak kunci asing dan lebih dari lima berkas sebelum service", () => {
    const { controller, verifications } = createController();

    expect(() =>
      controller.submit(
        { documents: [{ ...DOCUMENT, documentKey: DOCUMENT.objectKey }] },
        ACCOUNT,
      ),
    ).toThrow();

    expect(() =>
      controller.submit(
        {
          documents: Array.from({ length: 6 }, () => DOCUMENT),
        },
        ACCOUNT,
      ),
    ).toThrow();

    expect(verifications.submit).not.toHaveBeenCalled();
  });

  it("A-20 terbuka untuk ORGANIZER, A-21 juga mewajibkan email terverifikasi", () => {
    const proto = OrganizerVerificationController.prototype;

    expect(Reflect.getMetadata(ROLES_KEY, proto.overview)).toEqual([
      "ORGANIZER",
    ]);
    expect(
      Reflect.getMetadata(REQUIRE_EMAIL_VERIFIED_KEY, proto.overview),
    ).toBeUndefined();

    expect(Reflect.getMetadata(ROLES_KEY, proto.submit)).toEqual(["ORGANIZER"]);
    expect(Reflect.getMetadata(REQUIRE_EMAIL_VERIFIED_KEY, proto.submit)).toBe(
      true,
    );
  });
});
