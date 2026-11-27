import { describe, expect, it } from "vitest";
import type {
  VerificationDocumentRecord,
  VerificationOverviewRecord,
  VerificationSubmissionRecord,
} from "../organizer-verification.repository.js";
import { toOrganizerVerificationDto } from "../organizer-verification.presenter.js";

const CREATED_AT = new Date("2026-10-27T02:20:00.000Z");
const REVIEWED_AT = new Date("2026-10-28T02:20:00.000Z");

function document(
  overrides: Partial<VerificationDocumentRecord> = {},
): VerificationDocumentRecord {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    originalFilename: "sk-kepengurusan.pdf",
    mimeType: "application/pdf",
    sizeBytes: 482_113,
    createdAt: CREATED_AT,
    purgedAt: null,
    ...overrides,
  };
}

function submission(
  overrides: Partial<VerificationSubmissionRecord> = {},
): VerificationSubmissionRecord {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    status: "PENDING",
    notes: null,
    createdAt: CREATED_AT,
    reviewedAt: null,
    documents: [document()],
    ...overrides,
  };
}

function overview(
  overrides: Partial<VerificationOverviewRecord> = {},
): VerificationOverviewRecord {
  return {
    verificationStatus: "PENDING",
    emailVerifiedAt: CREATED_AT,
    submissions: [submission()],
    ...overrides,
  };
}

describe("A-20 verification overview presenter", () => {
  it("NOT_SUBMITTED tanpa pengajuan dan boleh mengajukan", () => {
    const dto = toOrganizerVerificationDto(
      overview({ verificationStatus: "PENDING", submissions: [] }),
    );

    expect(dto.verificationState).toBe("NOT_SUBMITTED");
    expect(dto.emailVerified).toBe(true);
    expect(dto.canSubmit).toBe(true);
    expect(dto.current).toBeNull();
    expect(dto.history).toEqual([]);
  });

  it("email belum terverifikasi membuat canSubmit false", () => {
    const dto = toOrganizerVerificationDto(
      overview({ emailVerifiedAt: null, submissions: [] }),
    );

    expect(dto.emailVerified).toBe(false);
    expect(dto.canSubmit).toBe(false);
  });

  it("PENDING tidak boleh mengajukan dan current berisi pengajuan terbaru", () => {
    const dto = toOrganizerVerificationDto(overview());

    expect(dto.verificationState).toBe("PENDING");
    expect(dto.canSubmit).toBe(false);
    expect(dto.current?.id).toBe(submission().id);
  });

  it("NEED_MORE_DOCS membolehkan pengajuan ulang dan memisahkan riwayat", () => {
    const newest = submission({
      id: "44444444-4444-4444-8444-444444444444",
      status: "NEED_MORE_DOCS",
      notes: "Tambahkan SK terbaru.",
      reviewedAt: REVIEWED_AT,
    });
    const previous = submission({
      id: "55555555-5555-4555-8555-555555555555",
      status: "NEED_MORE_DOCS",
      createdAt: new Date("2026-10-20T02:20:00.000Z"),
    });

    const dto = toOrganizerVerificationDto(
      overview({
        verificationStatus: "NEED_MORE_DOCS",
        submissions: [newest, previous],
      }),
    );

    expect(dto.verificationState).toBe("NEED_MORE_DOCS");
    expect(dto.canSubmit).toBe(true);
    expect(dto.current?.id).toBe(newest.id);
    expect(dto.current?.notes).toBe("Tambahkan SK terbaru.");
    expect(dto.current?.reviewedAt).toBe(REVIEWED_AT.toISOString());
    expect(dto.history.map((item) => item.id)).toEqual([previous.id]);
  });

  it("REJECTED dan APPROVED tidak dapat diajukan ulang", () => {
    for (const status of ["REJECTED", "APPROVED"] as const) {
      const dto = toOrganizerVerificationDto(
        overview({ verificationStatus: status }),
      );

      expect(dto.verificationState).toBe(status);
      expect(dto.canSubmit).toBe(false);
    }
  });

  it("berkas purged ditandai tanpa membocorkan document_key atau URL", () => {
    const dto = toOrganizerVerificationDto(
      overview({
        submissions: [
          submission({
            documents: [
              document({
                purgedAt: new Date("2027-01-01T00:00:00.000Z"),
              }),
            ],
          }),
        ],
      }),
    );

    expect(dto.current?.documents[0]).toEqual({
      id: "33333333-3333-4333-8333-333333333333",
      originalFilename: "sk-kepengurusan.pdf",
      mimeType: "application/pdf",
      sizeBytes: 482_113,
      createdAt: CREATED_AT.toISOString(),
      purged: true,
    });
    expect(dto.current?.documents[0]).not.toHaveProperty("documentKey");
    expect(dto.current?.documents[0]).not.toHaveProperty("url");
  });

  it("limits diambil dari konstanta unggah bersama", () => {
    const dto = toOrganizerVerificationDto(overview());

    expect(dto.limits).toEqual({
      maxFiles: 5,
      maxFileSizeBytes: 5_242_880,
      allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png"],
    });
  });
});
