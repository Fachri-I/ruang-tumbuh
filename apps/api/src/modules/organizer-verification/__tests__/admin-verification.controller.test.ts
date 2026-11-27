import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import { ROLES_KEY } from "../../../common/decorators/auth.decorators.js";
import { AdminVerificationController } from "../admin-verification.controller.js";
import type { AdminVerificationService } from "../admin-verification.service.js";

const ADMIN: AuthenticatedAccount = {
  id: "99999999-9999-4999-8999-999999999999",
  accountType: "ADMIN",
  role: "SUPER_ADMIN",
  email: "admin@ruangtumbuh.local",
  displayName: "Admin Ruang Tumbuh",
  emailVerified: true,
  verificationStatus: null,
  hasSubmission: false,
  passwordChangedAt: null,
};

const VERIFICATION_ID = "33333333-3333-4333-8333-333333333333";
const DOCUMENT_ID = "44444444-4444-4444-8444-444444444444";

function createController() {
  const verifications = {
    queue: vi.fn(async () => ({ data: [], meta: {} })),
    detail: vi.fn(async () => ({ id: VERIFICATION_ID })),
    previewUrl: vi.fn(async () => ({ url: "https://storage.example" })),
    decide: vi.fn(async () => ({ id: VERIFICATION_ID })),
  } as unknown as AdminVerificationService;

  return {
    controller: new AdminVerificationController(verifications),
    verifications,
  };
}

describe("AdminVerificationController", () => {
  it("A-38 menerapkan default status PENDING dan paginasi", async () => {
    const { controller, verifications } = createController();

    await controller.queue({});

    expect(verifications.queue).toHaveBeenCalledWith({
      status: "PENDING",
      page: 1,
      pageSize: 20,
    });
  });

  it("A-39 meneruskan verificationId", async () => {
    const { controller, verifications } = createController();

    await controller.detail({ verificationId: VERIFICATION_ID });

    expect(verifications.detail).toHaveBeenCalledWith(VERIFICATION_ID);
  });

  it("A-40 meneruskan admin dan kedua ID berkas", async () => {
    const { controller, verifications } = createController();

    await controller.previewUrl(
      { verificationId: VERIFICATION_ID, documentId: DOCUMENT_ID },
      ADMIN,
    );

    expect(verifications.previewUrl).toHaveBeenCalledWith(
      ADMIN,
      VERIFICATION_ID,
      DOCUMENT_ID,
    );
  });

  it("A-41 memvalidasi body dan meneruskan keputusan", async () => {
    const { controller, verifications } = createController();

    await controller.decide(
      { verificationId: VERIFICATION_ID },
      { decision: "NEED_MORE_DOCS", notes: "  Mohon unggah SK 2026.  " },
      ADMIN,
    );

    expect(verifications.decide).toHaveBeenCalledWith(
      ADMIN,
      VERIFICATION_ID,
      { decision: "NEED_MORE_DOCS", notes: "Mohon unggah SK 2026." },
    );
  });

  it("A-41 menolak catatan kosong untuk REJECTED/NEED_MORE_DOCS", () => {
    const { controller, verifications } = createController();

    expect(() =>
      controller.decide(
        { verificationId: VERIFICATION_ID },
        { decision: "REJECTED" },
        ADMIN,
      ),
    ).toThrow();

    expect(verifications.decide).not.toHaveBeenCalled();
  });

  it("parameter bukan UUID dijawab 404", () => {
    const { controller, verifications } = createController();

    expect(() => controller.detail({ verificationId: "bukan-uuid" })).toThrow(
      expect.objectContaining({ code: "NOT_FOUND", httpStatus: 404 }),
    );
    expect(() =>
      controller.previewUrl(
        { verificationId: VERIFICATION_ID, documentId: "bukan-uuid" },
        ADMIN,
      ),
    ).toThrow(expect.objectContaining({ code: "NOT_FOUND", httpStatus: 404 }));

    expect(verifications.detail).not.toHaveBeenCalled();
    expect(verifications.previewUrl).not.toHaveBeenCalled();
  });

  it("seluruh rute hanya untuk SUPER_ADMIN", () => {
    expect(
      Reflect.getMetadata(ROLES_KEY, AdminVerificationController),
    ).toEqual(["SUPER_ADMIN"]);
  });
});
