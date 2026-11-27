import { randomUUID } from "node:crypto";
import {
  createDb,
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
} from "@ruang-tumbuh/db";
import { and, desc, eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { StorageService } from "../../uploads/storage.service.js";
import { OrganizerVerificationRepository } from "../organizer-verification.repository.js";
import { OrganizerVerificationService } from "../organizer-verification.service.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const EMAIL_PREFIX = "it-w2-12-";

const integration = TEST_DATABASE_URL ? describe : describe.skip;

interface TestDocument {
  objectKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
}

function documentFor(
  organizationId: string,
  overrides: Partial<TestDocument> = {},
): TestDocument {
  return {
    objectKey: `legal-documents/${organizationId}/${randomUUID()}.pdf`,
    originalFilename: "sk-kepengurusan.pdf",
    mimeType: "application/pdf",
    sizeBytes: 482_113,
    ...overrides,
  };
}

integration("organizer verification A-20/A-21 (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;
  let repository: OrganizerVerificationRepository;
  let service: OrganizerVerificationService;

  async function cleanup(): Promise<void> {
    const rows = await connection.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(like(organizations.email, `${EMAIL_PREFIX}%`));
    const organizationIds = rows.map((row) => row.id);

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

  async function createOrganization(): Promise<AuthenticatedAccount> {
    const [organization] = await connection.db
      .insert(organizations)
      .values({
        email: `${EMAIL_PREFIX}${randomUUID()}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "HIMTI UIN Walisongo",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: organizations.id, email: organizations.email });

    return {
      id: organization!.id,
      accountType: "ORGANIZER",
      role: "ORGANIZER",
      email: organization!.email,
      displayName: "HIMTI UIN Walisongo",
      emailVerified: true,
      verificationStatus: "PENDING",
      hasSubmission: false,
      passwordChangedAt: null,
    };
  }

  async function markNeedMoreDocs(organizationId: string): Promise<void> {
    const [latest] = await connection.db
      .select({ id: organizationVerifications.id })
      .from(organizationVerifications)
      .where(eq(organizationVerifications.organizationId, organizationId))
      .orderBy(desc(organizationVerifications.createdAt))
      .limit(1);

    await connection.db
      .update(organizationVerifications)
      .set({
        status: "NEED_MORE_DOCS",
        notes: "Tambahkan SK terbaru.",
        reviewedAt: new Date(),
      })
      .where(eq(organizationVerifications.id, latest!.id));
    await connection.db
      .update(organizations)
      .set({ verificationStatus: "NEED_MORE_DOCS" })
      .where(eq(organizations.id, organizationId));
  }

  beforeAll(() => {
    connection = createDb(TEST_DATABASE_URL as string, 12);
    repository = new OrganizerVerificationRepository(connection);
    const storage = {
      verifyUploads: vi.fn(
        async (
          _purpose: string,
          _organizationId: string,
          documents: readonly TestDocument[],
        ) => documents.map((document) => ({ ...document })),
      ),
    } as unknown as StorageService;
    service = new OrganizerVerificationService(repository, storage);
  });

  afterAll(async () => {
    await cleanup();
    await connection.pool.end();
  });

  it("A-20 NOT_SUBMITTED untuk organisasi baru", async () => {
    await cleanup();
    const account = await createOrganization();

    const overview = await service.overview(account);

    expect(overview).toMatchObject({
      verificationState: "NOT_SUBMITTED",
      emailVerified: true,
      canSubmit: true,
      current: null,
      history: [],
    });
  });

  it("A-21 membuat pengajuan PENDING, berkas, dan status organisasi", async () => {
    await cleanup();
    const account = await createOrganization();
    const document = documentFor(account.id);

    const submission = await service.submit(account, {
      documents: [document],
    });

    expect(submission.status).toBe("PENDING");
    expect(submission.documents).toHaveLength(1);
    expect(submission.documents[0]).toMatchObject({
      originalFilename: "sk-kepengurusan.pdf",
      mimeType: "application/pdf",
      sizeBytes: 482_113,
      purged: false,
    });

    const [organization] = await connection.db
      .select({ verificationStatus: organizations.verificationStatus })
      .from(organizations)
      .where(eq(organizations.id, account.id));
    expect(organization!.verificationStatus).toBe("PENDING");

    const [storedDocument] = await connection.db
      .select({
        documentKey: organizationVerificationDocuments.documentKey,
      })
      .from(organizationVerificationDocuments)
      .where(
        eq(
          organizationVerificationDocuments.verificationId,
          submission.id,
        ),
      );
    expect(storedDocument!.documentKey).toBe(document.objectKey);
  });

  it("A-21 menolak pengajuan kedua saat masih PENDING", async () => {
    await cleanup();
    const account = await createOrganization();

    await service.submit(account, { documents: [documentFor(account.id)] });

    await expect(
      service.submit(account, { documents: [documentFor(account.id)] }),
    ).rejects.toMatchObject({ code: "VERIFICATION_ALREADY_PENDING" });
  });

  it("dua pengajuan paralel: tepat satu sukses", async () => {
    await cleanup();
    const account = await createOrganization();

    const results = await Promise.allSettled([
      service.submit(account, { documents: [documentFor(account.id)] }),
      service.submit(account, { documents: [documentFor(account.id)] }),
    ]);

    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);

    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(rejected).toHaveLength(1);
    expect(rejected[0]!.reason).toMatchObject({
      code: "VERIFICATION_ALREADY_PENDING",
    });

    const rows = await connection.db
      .select({ id: organizationVerifications.id })
      .from(organizationVerifications)
      .where(eq(organizationVerifications.organizationId, account.id));
    expect(rows).toHaveLength(1);
  });

  it("NEED_MORE_DOCS membuat baris baru dan menyimpan riwayat", async () => {
    await cleanup();
    const account = await createOrganization();

    const first = await service.submit(account, {
      documents: [documentFor(account.id)],
    });
    await markNeedMoreDocs(account.id);

    const second = await service.submit(account, {
      documents: [documentFor(account.id)],
    });

    expect(second.id).not.toBe(first.id);

    const overview = await service.overview(account);
    expect(overview.verificationState).toBe("PENDING");
    expect(overview.canSubmit).toBe(false);
    expect(overview.current?.id).toBe(second.id);
    expect(overview.history.map((item) => item.id)).toEqual([first.id]);

    const rows = await connection.db
      .select({ id: organizationVerifications.id })
      .from(organizationVerifications)
      .where(eq(organizationVerifications.organizationId, account.id));
    expect(rows).toHaveLength(2);
  });

  it("berkas yang sudah dipakai pengajuan lain ditolak 422", async () => {
    await cleanup();
    const account = await createOrganization();
    const document = documentFor(account.id);

    await service.submit(account, { documents: [document] });
    await markNeedMoreDocs(account.id);

    await expect(
      service.submit(account, { documents: [document] }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: [{ code: "FILE_NOT_UPLOADED" }],
    });
  });

  it("A-20 menyembunyikan document_key dan menandai berkas purged", async () => {
    await cleanup();
    const account = await createOrganization();

    const submission = await service.submit(account, {
      documents: [documentFor(account.id)],
    });
    await connection.db
      .update(organizationVerificationDocuments)
      .set({ purgedAt: new Date() })
      .where(
        and(
          eq(
            organizationVerificationDocuments.verificationId,
            submission.id,
          ),
        ),
      );

    const overview = await service.overview(account);

    expect(overview.current).not.toBeNull();
    expect(overview.current!.documents[0]!.purged).toBe(true);
    expect(overview.current!.documents[0]).not.toHaveProperty("documentKey");
  });
});
