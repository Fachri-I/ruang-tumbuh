import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import type { ApiMeta } from "@/lib/api/client";
import {
  MOCK_ADMIN_OVERDUE_VERIFICATION_ID,
  MOCK_ADMIN_PURGED_DOCUMENT_ID,
  MOCK_ADMIN_PURGED_VERIFICATION_ID,
  MOCK_ADMIN_VERIFICATION_ID,
  clearMockAdminVerifications,
  resetMockAdminVerifications,
} from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import {
  decideAdminVerification,
  getAdminVerificationDetail,
  getAdminVerificationQueue,
  readAdminQueueCounters,
  requestAdminPreviewUrl,
} from "./api";

const APPROVED_ID = "88888888-8888-4888-8888-888888888887";
const DOCUMENT_ID = "99999999-9999-4999-8999-999999999911";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => resetMockAdminVerifications());
afterEach(() => {
  resetMockAdminVerifications();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("getAdminVerificationQueue (A-38)", () => {
  it("mengurutkan PENDING dari yang paling lama dan mengirim counts", async () => {
    const result = await getAdminVerificationQueue({ status: "PENDING" });

    expect(result.data).toHaveLength(4);
    expect(result.data.map((item) => item.id)).toEqual([
      MOCK_ADMIN_OVERDUE_VERIFICATION_ID,
      MOCK_ADMIN_VERIFICATION_ID,
      "88888888-8888-4888-8888-888888888883",
      MOCK_ADMIN_PURGED_VERIFICATION_ID,
    ]);
    expect(result.data[0]).toMatchObject({
      isOverdue: true,
      documentCount: 1,
      organization: { name: "HIMTI UIN Walisongo" },
    });
    expect(result.data[1]?.documentCount).toBe(3);
    expect(readAdminQueueCounters(result.meta)).toEqual({
      counts: {
        PENDING: 4,
        NEED_MORE_DOCS: 2,
        APPROVED: 1,
        REJECTED: 1,
      },
      overdueCount: 1,
    });
    expect(result.meta).toMatchObject({
      page: 1,
      pageSize: 20,
      totalItems: 4,
      totalPages: 1,
    });
  });

  it("memfilter status lain dan membagi halaman", async () => {
    const approved = await getAdminVerificationQueue({ status: "APPROVED" });

    expect(approved.data).toHaveLength(1);
    expect(approved.data[0]).toMatchObject({
      id: APPROVED_ID,
      reviewedAt: "2026-12-02T04:00:00.000Z",
      isOverdue: false,
    });

    const secondPage = await getAdminVerificationQueue({
      status: "PENDING",
      page: 2,
      pageSize: 2,
    });

    expect(secondPage.data).toHaveLength(2);
    expect(secondPage.meta).toMatchObject({
      page: 2,
      pageSize: 2,
      totalItems: 4,
      totalPages: 2,
    });
  });

  it("mengembalikan daftar kosong ketika antrean bersih", async () => {
    clearMockAdminVerifications();

    const result = await getAdminVerificationQueue({ status: "PENDING" });

    expect(result.data).toEqual([]);
    expect(readAdminQueueCounters(result.meta)).toEqual({
      counts: { PENDING: 0, NEED_MORE_DOCS: 0, APPROVED: 0, REJECTED: 0 },
      overdueCount: 0,
    });
  });

  it("menolak meta yang tidak lengkap", () => {
    expect(readAdminQueueCounters(undefined)).toBeNull();
    expect(
      readAdminQueueCounters({
        page: 1,
        pageSize: 20,
        totalItems: 1,
        totalPages: 1,
      } as ApiMeta),
    ).toBeNull();
    expect(
      readAdminQueueCounters({
        page: 1,
        pageSize: 20,
        totalItems: 1,
        totalPages: 1,
        counts: { PENDING: 1 },
        overdueCount: 0,
      } as ApiMeta),
    ).toBeNull();
  });
});

describe("getAdminVerificationDetail (A-39)", () => {
  it("mengirim organisasi, peninjau, dan riwayat pengajuan", async () => {
    const detail = await getAdminVerificationDetail(MOCK_ADMIN_VERIFICATION_ID);

    expect(detail).toMatchObject({
      id: MOCK_ADMIN_VERIFICATION_ID,
      status: "PENDING",
      reviewedBy: null,
      organization: {
        name: "HIMA Informatika",
        emailDomain: "univ.ac.id",
        domainAutoValidated: true,
      },
    });
    expect(detail.documents).toHaveLength(3);
    expect(detail.history).toHaveLength(1);
    expect(detail.history[0]?.status).toBe("NEED_MORE_DOCS");
  });

  it("menandai berkas yang sudah dihapus", async () => {
    const detail = await getAdminVerificationDetail(
      MOCK_ADMIN_PURGED_VERIFICATION_ID,
    );

    expect(
      detail.documents.find(
        (document) => document.id === MOCK_ADMIN_PURGED_DOCUMENT_ID,
      ),
    ).toMatchObject({ purged: true });
  });

  it("menjawab 404 untuk ID yang tidak dikenal", async () => {
    await expect(
      getAdminVerificationDetail("00000000-0000-4000-8000-000000000000"),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});

describe("requestAdminPreviewUrl (A-40)", () => {
  it("mengembalikan tautan sementara 120 detik", async () => {
    const preview = await requestAdminPreviewUrl(
      MOCK_ADMIN_VERIFICATION_ID,
      DOCUMENT_ID,
    );

    expect(preview.url).toContain(MOCK_ADMIN_VERIFICATION_ID);
    expect(preview.url).toContain(DOCUMENT_ID);
    expect(preview).toMatchObject({
      mimeType: "application/pdf",
      originalFilename: "SK Organisasi Mahasiswa.pdf",
    });
    expect(Number.isNaN(Date.parse(preview.expiresAt))).toBe(false);
  });

  it("menolak berkas yang sudah dihapus", async () => {
    await expect(
      requestAdminPreviewUrl(
        MOCK_ADMIN_PURGED_VERIFICATION_ID,
        MOCK_ADMIN_PURGED_DOCUMENT_ID,
      ),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("menolak documentId yang bukan milik pengajuan", async () => {
    await expect(
      requestAdminPreviewUrl(
        MOCK_ADMIN_VERIFICATION_ID,
        MOCK_ADMIN_PURGED_DOCUMENT_ID,
      ),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});

describe("decideAdminVerification (A-41)", () => {
  it("mewajibkan catatan untuk NEED_MORE_DOCS dan REJECTED", async () => {
    await expect(
      decideAdminVerification(MOCK_ADMIN_VERIFICATION_ID, {
        decision: "NEED_MORE_DOCS",
      }),
    ).rejects.toMatchObject({ status: 422, code: "NOTES_REQUIRED" });

    await expect(
      decideAdminVerification(MOCK_ADMIN_VERIFICATION_ID, {
        decision: "REJECTED",
        notes: "   ",
      }),
    ).rejects.toMatchObject({ status: 422, code: "NOTES_REQUIRED" });
  });

  it("menolak catatan yang melebihi 2.000 karakter", async () => {
    await expect(
      decideAdminVerification(MOCK_ADMIN_VERIFICATION_ID, {
        decision: "REJECTED",
        notes: "x".repeat(2001),
      }),
    ).rejects.toMatchObject({ status: 422, code: "VALIDATION_FAILED" });
  });

  it("menyetujui pengajuan dan memperbarui detail", async () => {
    const detail = await decideAdminVerification(MOCK_ADMIN_VERIFICATION_ID, {
      decision: "APPROVED",
    });

    expect(detail).toMatchObject({
      id: MOCK_ADMIN_VERIFICATION_ID,
      status: "APPROVED",
      notes: null,
      reviewedBy: { fullName: "Super Admin" },
    });
    expect(detail.reviewedAt).not.toBeNull();

    const queue = await getAdminVerificationQueue({ status: "PENDING" });

    expect(queue.data.map((item) => item.id)).not.toContain(
      MOCK_ADMIN_VERIFICATION_ID,
    );
  });

  it("menyimpan catatan penolakan", async () => {
    const detail = await decideAdminVerification(MOCK_ADMIN_VERIFICATION_ID, {
      decision: "REJECTED",
      notes: "Dokumen legalitas tidak sesuai.",
    });

    expect(detail.status).toBe("REJECTED");
    expect(detail.notes).toBe("Dokumen legalitas tidak sesuai.");
  });

  it("menolak keputusan kedua dengan VERIFICATION_ALREADY_DECIDED", async () => {
    await expect(
      decideAdminVerification(APPROVED_ID, { decision: "APPROVED" }),
    ).rejects.toMatchObject({
      status: 409,
      code: "VERIFICATION_ALREADY_DECIDED",
    });
  });

  it("menolak keputusan tidak dikenal", async () => {
    await expect(
      decideAdminVerification(MOCK_ADMIN_VERIFICATION_ID, {
        decision: "PENDING" as never,
      }),
    ).rejects.toMatchObject({ status: 422, code: "VALIDATION_FAILED" });
  });
});
