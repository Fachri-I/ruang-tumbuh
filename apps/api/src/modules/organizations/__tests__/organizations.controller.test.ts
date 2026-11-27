import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import {
  REQUIRE_VERIFIED_ORGANIZER_KEY,
  ROLES_KEY,
} from "../../../common/decorators/auth.decorators.js";
import { OrganizationsController } from "../organizations.controller.js";
import type { OrganizationsService } from "../organizations.service.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "33333333-3333-4333-8333-333333333333",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "himti@walisongo.ac.id",
  displayName: "HIMTI UIN Walisongo",
  emailVerified: true,
  verificationStatus: "APPROVED",
  hasSubmission: true,
  passwordChangedAt: null,
};

function createController() {
  const organizations = {
    profile: vi.fn(async () => ({ id: ACCOUNT.id })),
    dashboard: vi.fn(async () => ({ counts: {}, recentEvents: [] })),
  };

  return {
    controller: new OrganizationsController(
      organizations as unknown as OrganizationsService,
    ),
    organizations,
  };
}

describe("OrganizationsController A-19/A-23", () => {
  it("A-19 terbuka untuk semua penyelenggara", () => {
    const handler = OrganizationsController.prototype.profile;

    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(["ORGANIZER"]);
    expect(Reflect.getMetadata(REQUIRE_VERIFIED_ORGANIZER_KEY, handler)).toBe(
      undefined,
    );
  });

  it("A-23 hanya untuk penyelenggara terverifikasi", () => {
    const handler = OrganizationsController.prototype.dashboard;

    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(["ORGANIZER"]);
    expect(Reflect.getMetadata(REQUIRE_VERIFIED_ORGANIZER_KEY, handler)).toBe(
      true,
    );
  });

  it("A-23 memakai akun sesi", async () => {
    const { controller, organizations } = createController();

    await controller.dashboard(ACCOUNT);

    expect(organizations.dashboard).toHaveBeenCalledWith(ACCOUNT);
  });
});
