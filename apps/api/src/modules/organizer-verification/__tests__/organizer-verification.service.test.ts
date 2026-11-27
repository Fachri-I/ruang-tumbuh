import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { StorageService } from "../../uploads/storage.service.js";
import { OrganizerVerificationService } from "../organizer-verification.service.js";
import type {
  OrganizerVerificationRepository,
  VerificationOverviewRecord,
  VerificationSubmissionRecord,
} from "../organizer-verification.repository.js";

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

const CREATED_AT = new Date("2026-10-27T02:20:00.000Z");

const DOCUMENT = {
  objectKey: `legal-documents/${ACCOUNT.id}/22222222-2222-4222-8222-222222222222.pdf`,
  originalFilename: "sk-kepengurusan.pdf",
  mimeType: "application/pdf",
  sizeBytes: 482_113,
};

const SUBMISSION: VerificationSubmissionRecord = {
  id: "33333333-3333-4333-8333-333333333333",
  status: "PENDING",
  notes: null,
  createdAt: CREATED_AT,
  reviewedAt: null,
  documents: [
    {
      id: "44444444-4444-4444-8444-444444444444",
      originalFilename: DOCUMENT.originalFilename,
      mimeType: DOCUMENT.mimeType,
      sizeBytes: DOCUMENT.sizeBytes,
      createdAt: CREATED_AT,
      purgedAt: null,
    },
  ],
};

const OVERVIEW: VerificationOverviewRecord = {
  verificationStatus: "PENDING",
  emailVerifiedAt: CREATED_AT,
  submissions: [SUBMISSION],
};

function createService(options: {
  state?: { latestStatus: VerificationSubmissionRecord["status"] | null } | null;
  overview?: VerificationOverviewRecord | null;
} = {}) {
  const repository = {
    findOverview: vi.fn(async () =>
      options.overview === undefined ? OVERVIEW : options.overview,
    ),
    findSubmissionState: vi.fn(async () =>
      options.state === undefined ? { latestStatus: null } : options.state,
    ),
    submit: vi.fn(async () => SUBMISSION),
  } as unknown as OrganizerVerificationRepository;

  const storage = {
    verifyUploads: vi.fn(
      async (
        _purpose: string,
        _organizationId: string,
        documents: readonly (typeof DOCUMENT)[],
      ) => documents.map((document) => ({ ...document })),
    ),
  } as unknown as StorageService;

  return {
    service: new OrganizerVerificationService(repository, storage),
    repository,
    storage,
  };
}

describe("OrganizerVerificationService", () => {
  describe("A-20 overview", () => {
    it("meneruskan akun ke repository dan memetakan hasilnya", async () => {
      const { service, repository } = createService();

      const result = await service.overview(ACCOUNT);

      expect(repository.findOverview).toHaveBeenCalledWith(ACCOUNT.id);
      expect(result.verificationState).toBe("PENDING");
      expect(result.current?.id).toBe(SUBMISSION.id);
    });

    it("404 bila organisasi tidak ditemukan", async () => {
      const { service } = createService({ overview: null });

      await expect(service.overview(ACCOUNT)).rejects.toMatchObject({
        code: "NOT_FOUND",
        httpStatus: 404,
      });
    });
  });

  describe("A-21 submit", () => {
    it("menolak PENDING sebelum memeriksa berkas", async () => {
      const { service, storage, repository } = createService({
        state: { latestStatus: "PENDING" },
      });

      await expect(
        service.submit(ACCOUNT, { documents: [DOCUMENT] }),
      ).rejects.toMatchObject({ code: "VERIFICATION_ALREADY_PENDING" });

      expect(storage.verifyUploads).not.toHaveBeenCalled();
      expect(repository.submit).not.toHaveBeenCalled();
    });

    it("menolak REJECTED dan APPROVED sebagai tidak dapat diajukan ulang", async () => {
      for (const status of ["REJECTED", "APPROVED"] as const) {
        const { service, storage } = createService({
          state: { latestStatus: status },
        });

        await expect(
          service.submit(ACCOUNT, { documents: [DOCUMENT] }),
        ).rejects.toMatchObject({ code: "VERIFICATION_NOT_RESUBMITTABLE" });

        expect(storage.verifyUploads).not.toHaveBeenCalled();
      }
    });

    it("memverifikasi berkas ke storage sebelum transaksi", async () => {
      const { service, storage, repository } = createService();

      await service.submit(ACCOUNT, { documents: [DOCUMENT] });

      expect(storage.verifyUploads).toHaveBeenCalledWith(
        "VERIFICATION_DOCUMENT",
        ACCOUNT.id,
        [DOCUMENT],
      );
      expect(repository.submit).toHaveBeenCalledWith(ACCOUNT.id, [DOCUMENT]);
    });

    it("mengizinkan pengajuan ulang setelah NEED_MORE_DOCS", async () => {
      const { service, storage } = createService({
        state: { latestStatus: "NEED_MORE_DOCS" },
      });

      const result = await service.submit(ACCOUNT, { documents: [DOCUMENT] });

      expect(storage.verifyUploads).toHaveBeenCalledTimes(1);
      expect(result).toMatchObject({ id: SUBMISSION.id, status: "PENDING" });
      expect(result.documents[0]).not.toHaveProperty("documentKey");
    });

    it("404 bila organisasi tidak ditemukan", async () => {
      const { service, storage } = createService({ state: null });

      await expect(
        service.submit(ACCOUNT, { documents: [DOCUMENT] }),
      ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

      expect(storage.verifyUploads).not.toHaveBeenCalled();
    });

    it("meneruskan galat verifikasi storage apa adanya", async () => {
      const { service, storage, repository } = createService();
      const failure = Object.assign(new Error("berkas hilang"), {
        code: "FILE_NOT_UPLOADED",
        httpStatus: 422,
      });
      storage.verifyUploads = vi.fn(async () => {
        throw failure;
      });

      await expect(
        service.submit(ACCOUNT, { documents: [DOCUMENT] }),
      ).rejects.toBe(failure);

      expect(repository.submit).not.toHaveBeenCalled();
    });
  });
});
