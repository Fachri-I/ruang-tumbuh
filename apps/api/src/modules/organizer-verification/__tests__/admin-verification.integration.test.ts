import { randomUUID } from "node:crypto";
import {
  admins,
  createDb,
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
} from "@ruang-tumbuh/db";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { EmailProducer } from "../../../common/email/email-producer.service.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type { StorageService } from "../../uploads/storage.service.js";
import { AdminVerificationRepository } from "../admin-verification.repository.js";
import { AdminVerificationService } from "../admin-verification.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w2-13-";
const ADMIN_PREFIX = "it-w2-13-admin-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

const ADMIN: AuthenticatedAccount = {
  id: "",
  accountType: "ADMIN",
  role: "SUPER_ADMIN",
  email: "admin@ruangtumbuh.local",
  displayName: "Admin Ruang Tumbuh",
  emailVerified: true,
  verificationStatus: null,
  hasSubmission: false,
  passwordChangedAt: null,
};

integration("admin verification A-38..A-41 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: AdminVerificationRepository;
  let service: AdminVerificationService;
  let storage: { presignGet: ReturnType<typeof vi.fn> };
  let email: { enqueueVerificationDecision: ReturnType<typeof vi.fn> };
  let adminId: string;

  async function cleanup(): Promise<void> {
    const organizationRows = await connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    const organizationIds = organizationRows.map((row) => row.id);

    if (organizationIds.length > 0) {
      const verifications = await connection.db
        .select({ id: organizationVerifications.id })
        .from(organizationVerifications)
        .where(
          inArray(organizationVerifications.organizationId, organizationIds),
        );
      const verificationIds = verifications.map((row) => row.id);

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
    }

    await connection.db
      .delete(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
  }

  async function createOrganization(
    overrides: {
      verificationStatus?: "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";
      deletedAt?: Date | null;
    } = {},
  ): Promise<string> {
    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HIMTI UIN Walisongo",
        verificationStatus: overrides.verificationStatus ?? "PENDING",
        emailVerifiedAt: new Date(),
        deletedAt: overrides.deletedAt ?? null,
      })
      .returning({ id: organizations.id });

    return organization!.id;
  }

  async function createVerification(
    organizationId: string,
    input: {
      status?: "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";
      createdAt?: Date;
      notes?: string | null;
      reviewedAt?: Date | null;
      reviewedBy?: string | null;
      documentCount?: number;
    } = {},
  ): Promise<string> {
    const status = input.status ?? "PENDING";
    const [verification] = await connection.db
      .insert(organizationVerifications)
      .values({
        organizationId,
        status,
        notes: input.notes ?? null,
        createdAt: input.createdAt ?? new Date(),
        reviewedAt:
          status === "PENDING"
            ? null
            : (input.reviewedAt ?? new Date()),
        reviewedBy:
          status === "PENDING" ? null : (input.reviewedBy ?? adminId),
      })
      .returning({ id: organizationVerifications.id });

    const count = input.documentCount ?? 0;
    if (count > 0) {
      await connection.db.insert(organizationVerificationDocuments).values(
        Array.from({ length: count }, () => ({
          verificationId: verification!.id,
          documentKey: `legal-documents/${organizationId}/${randomUUID()}.pdf`,
          originalFilename: "sk-kepengurusan.pdf",
          mimeType: "application/pdf",
          sizeBytes: 482_113,
        })),
      );
    }

    return verification!.id;
  }

  beforeAll(async () => {
    connection = createDb(TEST_DATABASE_URL as string, 12);

    const [admin] = await connection.db
      .insert(admins)
      .values({
        email: `${ADMIN_PREFIX}${randomUUID()}@ruangtumbuh.local`,
        passwordHash: "argon2-hash",
        fullName: "Admin Ruang Tumbuh",
      })
      .returning({ id: admins.id });
    adminId = admin!.id;
    ADMIN.id = adminId;

    repository = new AdminVerificationRepository(connection);
    storage = {
      presignGet: vi.fn(
        async () => "https://storage.example/legal/berkas.pdf",
      ),
    };
    email = {
      enqueueVerificationDecision: vi.fn(async () => true),
    };

    service = new AdminVerificationService(
      repository,
      storage as unknown as StorageService,
      { assertWithin: vi.fn(async () => undefined) } as unknown as RateLimitService,
      email as unknown as EmailProducer,
    );
  });

  afterAll(async () => {
    await cleanup();
    await connection.db
      .delete(admins)
      .where(like(admins.email, `${ADMIN_PREFIX}%`));
    await connection.pool.end();
  });

  it("A-38 mengurutkan PENDING paling lama dulu dan menghitung counts", async () => {
    await cleanup();
    const before = await service.queue({
      status: "PENDING",
      page: 1,
      pageSize: 1,
    });
    const oldOrganization = await createOrganization();
    const freshOrganization = await createOrganization();
    const approvedOrganization = await createOrganization({
      verificationStatus: "APPROVED",
    });
    const deletedOrganization = await createOrganization({ deletedAt: new Date() });

    const oldId = await createVerification(oldOrganization, {
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      documentCount: 2,
    });
    const freshId = await createVerification(freshOrganization, {
      createdAt: new Date(),
    });
    await createVerification(approvedOrganization, {
      status: "APPROVED",
      notes: "Lengkap.",
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      reviewedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    });
    await createVerification(deletedOrganization, {
      createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
    });

    const result = await service.queue({
      status: "PENDING",
      page: 1,
      pageSize: 20,
    });

    const ours = result.data.filter((item) =>
      [oldId, freshId].includes(item.id),
    );
    expect(ours.map((item) => item.id)).toEqual([oldId, freshId]);
    expect(ours[0]).toMatchObject({
      documentCount: 2,
      isOverdue: true,
    });
    expect(ours[1]).toMatchObject({ isOverdue: false });
    expect(result.meta.totalItems - before.meta.totalItems).toBe(2);
    expect(result.meta.counts.PENDING - before.meta.counts.PENDING).toBe(2);
    expect(result.meta.counts.APPROVED - before.meta.counts.APPROVED).toBe(1);
    expect(result.meta.overdueCount - before.meta.overdueCount).toBe(1);
  });

  it("A-38 status non-PENDING diurutkan reviewed_at terbaru", async () => {
    await cleanup();
    const before = await service.queue({
      status: "APPROVED",
      page: 1,
      pageSize: 1,
    });
    const firstOrganization = await createOrganization({
      verificationStatus: "APPROVED",
    });
    const secondOrganization = await createOrganization({
      verificationStatus: "APPROVED",
    });

    const older = await createVerification(firstOrganization, {
      status: "APPROVED",
      notes: "Lengkap.",
      reviewedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    });
    const newer = await createVerification(secondOrganization, {
      status: "APPROVED",
      notes: "Lengkap.",
      reviewedAt: new Date(Date.now() - 60 * 60 * 1000),
    });

    const result = await service.queue({
      status: "APPROVED",
      page: 1,
      pageSize: 20,
    });

    const ours = result.data.filter((item) =>
      [older, newer].includes(item.id),
    );
    expect(ours.map((item) => item.id)).toEqual([newer, older]);
    expect(result.meta.counts.APPROVED - before.meta.counts.APPROVED).toBe(2);
  });

  it("A-39 mengembalikan organisasi, peninjau, dan riwayat tanpa document_key", async () => {
    await cleanup();
    const organizationId = await createOrganization({
      verificationStatus: "APPROVED",
    });
    const previous = await createVerification(organizationId, {
      status: "NEED_MORE_DOCS",
      notes: "Tambahkan SK terbaru.",
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      reviewedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      documentCount: 1,
    });
    const current = await createVerification(organizationId, {
      status: "APPROVED",
      notes: "Dokumen lengkap.",
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      reviewedAt: new Date(Date.now() - 60 * 60 * 1000),
      documentCount: 2,
    });

    const detail = await service.detail(current);

    expect(detail).toMatchObject({
      id: current,
      status: "APPROVED",
      notes: "Dokumen lengkap.",
      reviewedBy: { id: adminId, fullName: "Admin Ruang Tumbuh" },
      organization: {
        id: organizationId,
        emailDomain: "walisongo.ac.id",
        domainAutoValidated: true,
      },
      history: [{ id: previous }],
    });
    expect(detail.documents).toHaveLength(2);
    expect(JSON.stringify(detail)).not.toContain("documentKey");
    expect(JSON.stringify(detail)).not.toContain("legal-documents/");
  });

  it("A-39 pengajuan tidak dikenal dijawab 404", async () => {
    await expect(
      service.detail("00000000-0000-4000-8000-000000000000"),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });
  });

  it("A-40 menolak berkas milik pengajuan lain (IDOR)", async () => {
    await cleanup();
    const firstOrganization = await createOrganization();
    const secondOrganization = await createOrganization();
    const firstVerification = await createVerification(firstOrganization, {
      documentCount: 1,
    });
    const secondVerification = await createVerification(secondOrganization, {
      documentCount: 1,
    });

    const [document] = await connection.db
      .select({ id: organizationVerificationDocuments.id })
      .from(organizationVerificationDocuments)
      .where(
        eq(
          organizationVerificationDocuments.verificationId,
          firstVerification,
        ),
      );

    await expect(
      service.previewUrl(ADMIN, secondVerification, document!.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND", httpStatus: 404 });
    expect(storage.presignGet).not.toHaveBeenCalled();
  });

  it("A-40 menerbitkan URL untuk berkas pengajuan yang benar", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const verificationId = await createVerification(organizationId, {
      documentCount: 1,
    });

    const [document] = await connection.db
      .select({
        id: organizationVerificationDocuments.id,
        documentKey: organizationVerificationDocuments.documentKey,
      })
      .from(organizationVerificationDocuments)
      .where(
        eq(organizationVerificationDocuments.verificationId, verificationId),
      );

    const result = await service.previewUrl(
      ADMIN,
      verificationId,
      document!.id,
    );

    expect(storage.presignGet).toHaveBeenCalledWith(document!.documentKey, {
      expiresInSeconds: 120,
      contentType: "application/pdf",
      filename: "sk-kepengurusan.pdf",
    });
    expect(result.url).toBe("https://storage.example/legal/berkas.pdf");
  });

  it("A-40 berkas yang sudah dipurge dijawab 404 (D-21)", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const verificationId = await createVerification(organizationId, {
      documentCount: 1,
    });

    await connection.db
      .update(organizationVerificationDocuments)
      .set({ purgedAt: new Date() })
      .where(
        eq(organizationVerificationDocuments.verificationId, verificationId),
      );

    const [document] = await connection.db
      .select({ id: organizationVerificationDocuments.id })
      .from(organizationVerificationDocuments)
      .where(
        eq(organizationVerificationDocuments.verificationId, verificationId),
      );

    await expect(
      service.previewUrl(ADMIN, verificationId, document!.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("A-41 menyetujui pengajuan, memperbarui organisasi, dan mengantrekan email", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const verificationId = await createVerification(organizationId);

    const detail = await service.decide(ADMIN, verificationId, {
      decision: "APPROVED",
      notes: "Dokumen lengkap.",
    });

    expect(detail).toMatchObject({
      id: verificationId,
      status: "APPROVED",
      notes: "Dokumen lengkap.",
      reviewedBy: { id: adminId },
    });

    const [verification] = await connection.db
      .select({
        status: organizationVerifications.status,
        reviewedBy: organizationVerifications.reviewedBy,
        reviewedAt: organizationVerifications.reviewedAt,
      })
      .from(organizationVerifications)
      .where(eq(organizationVerifications.id, verificationId));
    expect(verification).toMatchObject({
      status: "APPROVED",
      reviewedBy: adminId,
    });
    expect(verification!.reviewedAt).not.toBeNull();

    const [organization] = await connection.db
      .select({ verificationStatus: organizations.verificationStatus })
      .from(organizations)
      .where(eq(organizations.id, organizationId));
    expect(organization!.verificationStatus).toBe("APPROVED");

    expect(email.enqueueVerificationDecision).toHaveBeenCalledWith(
      "verification-approved",
      organizationId,
      verificationId,
    );
  });

  it("A-41 menolak keputusan kedua dengan VERIFICATION_ALREADY_DECIDED", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const verificationId = await createVerification(organizationId);

    await service.decide(ADMIN, verificationId, {
      decision: "NEED_MORE_DOCS",
      notes: "Mohon unggah SK 2026.",
    });

    await expect(
      service.decide(ADMIN, verificationId, {
        decision: "APPROVED",
      }),
    ).rejects.toMatchObject({
      code: "VERIFICATION_ALREADY_DECIDED",
      httpStatus: 409,
    });
  });

  it("A-41 dua admin paralel: satu sukses, satu VERIFICATION_ALREADY_DECIDED", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const verificationId = await createVerification(organizationId);

    const results = await Promise.allSettled([
      service.decide(ADMIN, verificationId, {
        decision: "APPROVED",
        notes: "Disetujui admin A.",
      }),
      service.decide(ADMIN, verificationId, {
        decision: "REJECTED",
        notes: "Ditolak admin B.",
      }),
    ]);

    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);

    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(rejected).toHaveLength(1);
    expect(rejected[0]!.reason).toMatchObject({
      code: "VERIFICATION_ALREADY_DECIDED",
    });

    const [verification] = await connection.db
      .select({ status: organizationVerifications.status })
      .from(organizationVerifications)
      .where(eq(organizationVerifications.id, verificationId));
    expect(["APPROVED", "REJECTED"]).toContain(verification!.status);
  });

  it("A-41 menolak NEED_MORE_DOCS tanpa catatan", async () => {
    await cleanup();
    const organizationId = await createOrganization();
    const verificationId = await createVerification(organizationId);

    await expect(
      service.decide(ADMIN, verificationId, {
        decision: "NEED_MORE_DOCS",
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      details: [{ field: "notes", code: "NOTES_REQUIRED" }],
    });

    const [verification] = await connection.db
      .select({ status: organizationVerifications.status })
      .from(organizationVerifications)
      .where(eq(organizationVerifications.id, verificationId));
    expect(verification!.status).toBe("PENDING");
  });

  it("A-38 mengecualikan organisasi terhapus dari counts dan daftar", async () => {
    await cleanup();
    const before = await service.queue({
      status: "PENDING",
      page: 1,
      pageSize: 1,
    });
    const activeOrganization = await createOrganization();
    const deletedOrganization = await createOrganization({
      deletedAt: new Date(),
    });

    const activeVerification = await createVerification(activeOrganization);
    const deletedVerification = await createVerification(deletedOrganization);

    const result = await service.queue({
      status: "PENDING",
      page: 1,
      pageSize: 50,
    });

    expect(result.meta.totalItems - before.meta.totalItems).toBe(1);
    expect(result.meta.counts.PENDING - before.meta.counts.PENDING).toBe(1);
    expect(result.data.map((item) => item.id)).toContain(activeVerification);
    expect(result.data.map((item) => item.id)).not.toContain(
      deletedVerification,
    );
  });

  it("A-38 meta.counts menghitung semua status walau filter berbeda", async () => {
    await cleanup();
    const before = await service.queue({
      status: "APPROVED",
      page: 1,
      pageSize: 1,
    });
    const pendingOrganization = await createOrganization();
    const approvedOrganization = await createOrganization({
      verificationStatus: "APPROVED",
    });

    await createVerification(pendingOrganization);
    const approvedVerification = await createVerification(
      approvedOrganization,
      {
        status: "APPROVED",
        notes: "Lengkap.",
      },
    );

    const result = await service.queue({
      status: "APPROVED",
      page: 1,
      pageSize: 50,
    });

    expect(result.data.map((item) => item.id)).toContain(
      approvedVerification,
    );
    expect(result.meta.counts.PENDING - before.meta.counts.PENDING).toBe(1);
    expect(result.meta.counts.APPROVED - before.meta.counts.APPROVED).toBe(1);
  });
});
