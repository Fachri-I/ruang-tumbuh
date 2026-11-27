import { describe, expect, it } from "vitest";
import type {
  AdminVerificationDetailRecord,
  AdminVerificationQueueRow,
} from "../admin-verification.repository.js";
import {
  toAdminVerificationDetailDto,
  toAdminVerificationQueueItemDto,
} from "../admin-verification.presenter.js";

const CREATED_AT = new Date("2026-10-27T02:20:00.000Z");

const ROW: AdminVerificationQueueRow = {
  id: "33333333-3333-4333-8333-333333333333",
  status: "PENDING",
  createdAt: CREATED_AT,
  reviewedAt: null,
  documentCount: 2,
  organization: {
    id: "11111111-1111-4111-8111-111111111111",
    name: "HIMTI UIN Walisongo",
    email: "himti@walisongo.ac.id",
  },
};

const DETAIL: AdminVerificationDetailRecord = {
  verification: {
    id: ROW.id,
    status: "APPROVED",
    notes: "Dokumen lengkap.",
    createdAt: CREATED_AT,
    reviewedAt: new Date("2026-10-28T02:20:00.000Z"),
    documents: [
      {
        id: "44444444-4444-4444-8444-444444444444",
        originalFilename: "sk-kepengurusan.pdf",
        mimeType: "application/pdf",
        sizeBytes: 482_113,
        createdAt: CREATED_AT,
        purgedAt: null,
      },
    ],
  },
  reviewedBy: {
    id: "55555555-5555-4555-8555-555555555555",
    fullName: "Admin Ruang Tumbuh",
  },
  organization: {
    id: ROW.organization.id,
    name: ROW.organization.name,
    email: ROW.organization.email,
    createdAt: new Date("2026-10-20T03:00:00.000Z"),
    emailVerifiedAt: new Date("2026-10-20T03:10:00.000Z"),
  },
  history: [
    {
      id: "66666666-6666-4666-8666-666666666666",
      status: "NEED_MORE_DOCS",
      notes: "Tambahkan SK terbaru.",
      createdAt: new Date("2026-10-25T02:20:00.000Z"),
      reviewedAt: new Date("2026-10-26T02:20:00.000Z"),
      documents: [],
    },
  ],
};

describe("admin verification presenter", () => {
  it("A-38 menandai PENDING yang melewati batas sebagai terlambat", () => {
    const overdueBefore = new Date("2026-10-28T02:20:00.000Z");

    expect(
      toAdminVerificationQueueItemDto(ROW, overdueBefore),
    ).toMatchObject({
      id: ROW.id,
      status: "PENDING",
      documentCount: 2,
      isOverdue: true,
      organization: ROW.organization,
    });
  });

  it("A-38 tidak menandai pengajuan baru atau status non-PENDING", () => {
    const fresh = { ...ROW, createdAt: new Date("2026-10-28T02:21:00.000Z") };
    const approved = {
      ...ROW,
      status: "APPROVED" as const,
      createdAt: new Date("2026-10-20T00:00:00.000Z"),
    };

    expect(
      toAdminVerificationQueueItemDto(
        fresh,
        new Date("2026-10-28T02:20:00.000Z"),
      ).isOverdue,
    ).toBe(false);
    expect(
      toAdminVerificationQueueItemDto(
        approved,
        new Date("2026-10-28T02:20:00.000Z"),
      ).isOverdue,
    ).toBe(false);
  });

  it("A-39 memetakan organisasi, peninjau, dan riwayat tanpa document_key", () => {
    const dto = toAdminVerificationDetailDto(DETAIL);

    expect(dto).toMatchObject({
      id: DETAIL.verification.id,
      status: "APPROVED",
      reviewedBy: DETAIL.reviewedBy,
      organization: {
        id: DETAIL.organization.id,
        emailDomain: "walisongo.ac.id",
        domainAutoValidated: true,
      },
      history: [{ id: DETAIL.history[0]!.id }],
    });
    expect(dto.documents[0]).not.toHaveProperty("documentKey");
    expect(JSON.stringify(dto)).not.toContain("documentKey");
  });

  it("A-39 domain selain ac.id tidak tervalidasi otomatis", () => {
    const dto = toAdminVerificationDetailDto({
      ...DETAIL,
      organization: {
        ...DETAIL.organization,
        email: "himti@kampus.example.org",
      },
    });

    expect(dto.organization.emailDomain).toBe("kampus.example.org");
    expect(dto.organization.domainAutoValidated).toBe(false);
  });
});
