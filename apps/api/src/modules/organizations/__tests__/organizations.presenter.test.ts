import { describe, expect, it } from "vitest";
import type { OrganizerProfileRecord } from "../organizations.repository.js";
import { toOrganizerProfileDto } from "../organizations.presenter.js";

const CREATED_AT = new Date("2026-10-20T03:00:00.000Z");
const VERIFIED_AT = new Date("2026-10-20T03:10:00.000Z");
const APPROVED_AT = new Date("2026-10-22T04:00:00.000Z");

function record(
  overrides: Partial<OrganizerProfileRecord> = {},
): OrganizerProfileRecord {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    name: "HIMTI UIN Walisongo",
    email: "himti@walisongo.ac.id",
    createdAt: CREATED_AT,
    emailVerifiedAt: VERIFIED_AT,
    verificationStatus: "APPROVED",
    hasSubmission: true,
    approvedAt: APPROVED_AT,
    ...overrides,
  };
}

describe("A-19 organizer profile presenter", () => {
  it("memetakan profil APPROVED beserta approvedAt", () => {
    expect(toOrganizerProfileDto(record())).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      name: "HIMTI UIN Walisongo",
      email: "himti@walisongo.ac.id",
      createdAt: CREATED_AT.toISOString(),
      emailVerifiedAt: VERIFIED_AT.toISOString(),
      verificationState: "APPROVED",
      approvedAt: APPROVED_AT.toISOString(),
    });
  });

  it("NOT_SUBMITTED bila organisasi belum punya pengajuan", () => {
    const dto = toOrganizerProfileDto(
      record({
        verificationStatus: "PENDING",
        hasSubmission: false,
        approvedAt: null,
        emailVerifiedAt: null,
      }),
    );

    expect(dto.verificationState).toBe("NOT_SUBMITTED");
    expect(dto.emailVerifiedAt).toBeNull();
    expect(dto.approvedAt).toBeNull();
  });

  it("tidak pernah memuat kolom internal", () => {
    const dto = toOrganizerProfileDto(record()) as unknown as Record<
      string,
      unknown
    >;

    expect(dto).not.toHaveProperty("passwordHash");
    expect(dto).not.toHaveProperty("password_hash");
    expect(dto).not.toHaveProperty("deletedAt");
    expect(dto).not.toHaveProperty("verificationStatus");
  });
});
