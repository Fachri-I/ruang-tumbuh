import { describe, expect, it } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import { toAccountDto } from "../account.presenter.js";

function account(
  overrides: Partial<AuthenticatedAccount> = {},
): AuthenticatedAccount {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    accountType: "STUDENT",
    role: "STUDENT",
    email: "nabila@example.com",
    displayName: "Nabila Rahma",
    emailVerified: true,
    verificationStatus: null,
    hasSubmission: false,
    passwordChangedAt: null,
    ...overrides,
  };
}

describe("toAccountDto", () => {
  it("mahasiswa: verificationState null dan homePath pendaftaran", () => {
    expect(toAccountDto(account())).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      accountType: "STUDENT",
      role: "STUDENT",
      email: "nabila@example.com",
      displayName: "Nabila Rahma",
      emailVerified: true,
      verificationState: null,
      homePath: "/student/registrations",
    });
  });

  it("penyelenggara APPROVED diarahkan ke /organizer", () => {
    const dto = toAccountDto(
      account({
        accountType: "ORGANIZER",
        role: "ORGANIZER",
        verificationStatus: "APPROVED",
        hasSubmission: true,
      }),
    );

    expect(dto.verificationState).toBe("APPROVED");
    expect(dto.homePath).toBe("/organizer");
  });

  it.each([
    [null, false],
    ["PENDING", true],
    ["NEED_MORE_DOCS", true],
    ["REJECTED", true],
  ] as const)(
    "penyelenggara dengan status %s dan submission %s diarahkan ke verifikasi",
    (verificationStatus, hasSubmission) => {
      const dto = toAccountDto(
        account({
          accountType: "ORGANIZER",
          role: "ORGANIZER",
          verificationStatus,
          hasSubmission,
        }),
      );

      expect(dto.homePath).toBe("/organizer/verification");
      expect(dto.verificationState).toBe(
        hasSubmission && verificationStatus
          ? verificationStatus
          : "NOT_SUBMITTED",
      );
    },
  );

  it("tidak membocorkan hash kata sandi atau kolom internal lain", () => {
    const dto = toAccountDto(
      account({ passwordChangedAt: new Date("2026-01-01T00:00:00.000Z") }),
    ) as unknown as Record<string, unknown>;

    expect(dto).not.toHaveProperty("passwordHash");
    expect(dto).not.toHaveProperty("passwordChangedAt");
    expect(dto).not.toHaveProperty("hasSubmission");
  });
});
