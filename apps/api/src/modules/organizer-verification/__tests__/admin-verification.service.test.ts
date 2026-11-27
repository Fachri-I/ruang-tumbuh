import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { EmailProducer } from "../../../common/email/email-producer.service.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type { StorageService } from "../../uploads/storage.service.js";
import type {
  AdminVerificationDetailRecord,
  AdminVerificationQueueResult,
} from "../admin-verification.repository.js";
import { AdminVerificationRepository } from "../admin-verification.repository.js";
import { AdminVerificationService } from "../admin-verification.service.js";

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

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";
const VERIFICATION_ID = "33333333-3333-4333-8333-333333333333";
const DOCUMENT_ID = "44444444-4444-4444-8444-444444444444";

const DETAIL: AdminVerificationDetailRecord = {
  verification: {
    id: VERIFICATION_ID,
    status: "PENDING",
    notes: null,
    createdAt: new Date("2026-10-27T02:20:00.000Z"),
    reviewedAt: null,
    documents: [
      {
        id: DOCUMENT_ID,
        originalFilename: "sk-kepengurusan.pdf",
        mimeType: "application/pdf",
        sizeBytes: 482_113,
        createdAt: new Date("2026-10-27T02:20:00.000Z"),
        purgedAt: null,
      },
    ],
  },
  reviewedBy: null,
  organization: {
    id: ORGANIZATION_ID,
    name: "HIMTI UIN Walisongo",
    email: "himti@walisongo.ac.id",
    createdAt: new Date("2026-10-20T03:00:00.000Z"),
    emailVerifiedAt: new Date("2026-10-20T03:10:00.000Z"),
  },
  history: [],
};

function createService(options: {
  queue?: AdminVerificationQueueResult;
  detail?: AdminVerificationDetailRecord | null;
  document?: {
    documentKey: string;
    mimeType: string;
    originalFilename: string;
    purgedAt: Date | null;
  } | null;
  decide?: () => Promise<{ organizationId: string }>;
} = {}) {
  const repository = {
    listQueue: vi.fn(
      async () =>
        options.queue ?? {
          rows: [],
          totalItems: 0,
          counts: {
            PENDING: 0,
            APPROVED: 0,
            REJECTED: 0,
            NEED_MORE_DOCS: 0,
          },
          overdueCount: 0,
        },
    ),
    findDetail: vi.fn(async () =>
      options.detail === undefined ? DETAIL : options.detail,
    ),
    findDocumentForPreview: vi.fn(async () =>
      options.document === undefined
        ? {
            documentKey: `legal-documents/${ORGANIZATION_ID}/berkas.pdf`,
            mimeType: "application/pdf",
            originalFilename: "sk-kepengurusan.pdf",
            purgedAt: null,
          }
        : options.document,
    ),
    decide: vi.fn(
      options.decide ?? (async () => ({ organizationId: ORGANIZATION_ID })),
    ),
  } as unknown as AdminVerificationRepository;

  const storage = {
    presignGet: vi.fn(async () => "https://storage.example/legal/berkas.pdf"),
  } as unknown as StorageService;

  const rateLimit = {
    assertWithin: vi.fn(async () => undefined),
  } as unknown as RateLimitService;

  const email = {
    enqueueVerificationDecision: vi.fn(async () => true),
  } as unknown as EmailProducer;

  return {
    service: new AdminVerificationService(
      repository,
      storage,
      rateLimit,
      email,
    ),
    repository,
    storage,
    rateLimit,
    email,
  };
}

describe("AdminVerificationService", () => {
  describe("A-38 queue", () => {
    it("memakai paginasi, cutoff, dan mengembalikan counts + overdueCount", async () => {
      const now = Date.now();
      const old = new Date(now - 10 * 24 * 60 * 60 * 1000);
      const fresh = new Date(now - 60 * 1000);
      const { service, repository } = createService({
        queue: {
          rows: [
            {
              id: VERIFICATION_ID,
              status: "PENDING",
              createdAt: old,
              reviewedAt: null,
              documentCount: 2,
              organization: {
                id: ORGANIZATION_ID,
                name: "HIMTI UIN Walisongo",
                email: "himti@walisongo.ac.id",
              },
            },
            {
              id: "77777777-7777-4777-8777-777777777777",
              status: "PENDING",
              createdAt: fresh,
              reviewedAt: null,
              documentCount: 1,
              organization: {
                id: "88888888-8888-4888-8888-888888888888",
                name: "BEM Fakultas",
                email: "bem@kampus.ac.id",
              },
            },
          ],
          totalItems: 25,
          counts: {
            PENDING: 25,
            APPROVED: 40,
            REJECTED: 3,
            NEED_MORE_DOCS: 7,
          },
          overdueCount: 4,
        },
      });

      const result = await service.queue({
        status: "PENDING",
        page: 2,
        pageSize: 10,
      });

      expect(repository.listQueue).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "PENDING",
          limit: 10,
          offset: 10,
          overdueBefore: expect.any(Date),
        }),
      );
      expect(result.data[0]!.isOverdue).toBe(true);
      expect(result.data[1]!.isOverdue).toBe(false);
      expect(result.meta).toMatchObject({
        page: 2,
        pageSize: 10,
        totalItems: 25,
        totalPages: 3,
        counts: { PENDING: 25, APPROVED: 40, REJECTED: 3, NEED_MORE_DOCS: 7 },
        overdueCount: 4,
      });
    });
  });

  describe("A-39 detail", () => {
    it("mengembalikan detail yang sudah dipetakan", async () => {
      const { service } = createService();

      const detail = await service.detail(VERIFICATION_ID);

      expect(detail).toMatchObject({
        id: VERIFICATION_ID,
        organization: {
          id: ORGANIZATION_ID,
          emailDomain: "walisongo.ac.id",
          domainAutoValidated: true,
        },
      });
    });

    it("404 bila pengajuan tidak dikenal", async () => {
      const { service } = createService({ detail: null });

      await expect(service.detail(VERIFICATION_ID)).rejects.toMatchObject({
        code: "NOT_FOUND",
        httpStatus: 404,
      });
    });
  });

  describe("A-40 preview", () => {
    it("membatasi 30 permintaan per 10 menit per admin", async () => {
      const { service, rateLimit } = createService();

      await service.previewUrl(ADMIN, VERIFICATION_ID, DOCUMENT_ID);

      expect(rateLimit.assertWithin).toHaveBeenCalledWith(
        `verification:preview:${ADMIN.id}`,
        30,
        600,
      );
    });

    it("menerbitkan presigned GET 120 detik dan mencatat log keamanan", async () => {
      const { service, storage } = createService();
      const logSpy = vi
        .spyOn(service["logger"], "log")
        .mockImplementation(() => undefined);

      const result = await service.previewUrl(
        ADMIN,
        VERIFICATION_ID,
        DOCUMENT_ID,
      );

      expect(storage.presignGet).toHaveBeenCalledWith(
        `legal-documents/${ORGANIZATION_ID}/berkas.pdf`,
        {
          expiresInSeconds: 120,
          contentType: "application/pdf",
          filename: "sk-kepengurusan.pdf",
        },
      );
      expect(result).toMatchObject({
        url: "https://storage.example/legal/berkas.pdf",
        mimeType: "application/pdf",
        originalFilename: "sk-kepengurusan.pdf",
      });
      expect(
        new Date(result.expiresAt).getTime() - Date.now(),
      ).toBeGreaterThan(100_000);
      expect(logSpy).toHaveBeenCalledWith(
        `[document_preview] adminId=${ADMIN.id} verificationId=${VERIFICATION_ID} documentId=${DOCUMENT_ID}`,
      );
    });

    it("404 bila berkas milik pengajuan lain atau tidak ada", async () => {
      const { service, storage } = createService({ document: null });

      await expect(
        service.previewUrl(ADMIN, VERIFICATION_ID, DOCUMENT_ID),
      ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });

      expect(storage.presignGet).not.toHaveBeenCalled();
    });

    it("404 bila berkas sudah dipurge (D-21)", async () => {
      const { service, storage } = createService({
        document: {
          documentKey: `legal-documents/${ORGANIZATION_ID}/berkas.pdf`,
          mimeType: "application/pdf",
          originalFilename: "sk-kepengurusan.pdf",
          purgedAt: new Date("2026-10-28T03:00:00.000Z"),
        },
      });

      await expect(
        service.previewUrl(ADMIN, VERIFICATION_ID, DOCUMENT_ID),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });

      expect(storage.presignGet).not.toHaveBeenCalled();
    });
  });

  describe("A-41 decision", () => {
    it.each([
      ["APPROVED", "verification-approved"],
      ["REJECTED", "verification-rejected"],
      ["NEED_MORE_DOCS", "verification-need-more-docs"],
    ] as const)(
      "meneruskan keputusan %s dan mengantrekan %s setelah commit",
      async (decision, template) => {
        const { service, repository, email } = createService();

        const result = await service.decide(ADMIN, VERIFICATION_ID, {
          decision,
          notes: decision === "APPROVED" ? undefined : "Catatan admin.",
        });

        expect(repository.decide).toHaveBeenCalledWith({
          verificationId: VERIFICATION_ID,
          adminId: ADMIN.id,
          decision,
          notes: decision === "APPROVED" ? null : "Catatan admin.",
        });
        expect(email.enqueueVerificationDecision).toHaveBeenCalledWith(
          template,
          ORGANIZATION_ID,
          VERIFICATION_ID,
        );
        expect(result.id).toBe(VERIFICATION_ID);
      },
    );

    it("tidak mengantrekan email bila pengajuan sudah diputuskan admin lain", async () => {
      const conflict = Object.assign(new Error("sudah diputuskan"), {
        code: "VERIFICATION_ALREADY_DECIDED",
        httpStatus: 409,
      });
      const { service, email } = createService({
        decide: async () => {
          throw conflict;
        },
      });

      await expect(
        service.decide(ADMIN, VERIFICATION_ID, {
          decision: "APPROVED",
        }),
      ).rejects.toBe(conflict);

      expect(email.enqueueVerificationDecision).not.toHaveBeenCalled();
    });
  });
});
