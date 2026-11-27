import "reflect-metadata";
import { describe, expect, it } from "vitest";
import {
  IS_PUBLIC_KEY,
  REQUIRE_EMAIL_VERIFIED_KEY,
  REQUIRE_VERIFIED_ORGANIZER_KEY,
  ROLES_KEY,
} from "../../decorators/auth.decorators.js";
import { AdminAuthController } from "../../../modules/auth/admin-auth.controller.js";
import { AuthController } from "../../../modules/auth/auth.controller.js";
import { AdminAnalyticsController } from "../../../modules/admin-analytics/admin-analytics.controller.js";
import { AdminVerificationController } from "../../../modules/organizer-verification/admin-verification.controller.js";
import { OrganizerVerificationController } from "../../../modules/organizer-verification/organizer-verification.controller.js";
import { OrganizationsController } from "../../../modules/organizations/organizations.controller.js";
import { UploadsController } from "../../../modules/uploads/uploads.controller.js";

interface ExpectedAccess {
  id: string;
  controller: new (...args: never[]) => object;
  method: string;
  public?: boolean;
  roles?: string[];
  emailVerified?: boolean;
  verifiedOrganizer?: boolean;
}

/**
 * Matriks otorisasi endpoint W2 (security S-08, BACKEND 14). Setiap rute
 * wajib punya `@Public()` atau `@Roles()` eksplisit; guard membaca metadata
 * ini pada setiap request sehingga perubahan dekorator langsung terdeteksi.
 */
const W2_MATRIX: readonly ExpectedAccess[] = [
  {
    id: "A-01",
    controller: AuthController,
    method: "signupStudent",
    public: true,
  },
  {
    id: "A-02",
    controller: AuthController,
    method: "signupOrganizer",
    public: true,
  },
  {
    id: "A-03",
    controller: AuthController,
    method: "verifyEmail",
    public: true,
  },
  {
    id: "A-04",
    controller: AuthController,
    method: "resendVerification",
    public: true,
  },
  { id: "A-05", controller: AuthController, method: "login", public: true },
  { id: "A-06", controller: AuthController, method: "logout", public: true },
  {
    id: "A-07",
    controller: AuthController,
    method: "me",
    roles: ["STUDENT", "ORGANIZER"],
  },
  {
    id: "A-08",
    controller: AuthController,
    method: "forgotPassword",
    public: true,
  },
  {
    id: "A-09",
    controller: AuthController,
    method: "resetPassword",
    public: true,
  },
  {
    id: "A-10",
    controller: AuthController,
    method: "changePassword",
    roles: ["STUDENT", "ORGANIZER"],
  },
  {
    id: "A-19",
    controller: OrganizationsController,
    method: "profile",
    roles: ["ORGANIZER"],
  },
  {
    id: "A-20",
    controller: OrganizerVerificationController,
    method: "overview",
    roles: ["ORGANIZER"],
  },
  {
    id: "A-21",
    controller: OrganizerVerificationController,
    method: "submit",
    roles: ["ORGANIZER"],
    emailVerified: true,
  },
  {
    id: "A-22",
    controller: UploadsController,
    method: "presign",
    roles: ["ORGANIZER"],
    emailVerified: true,
  },
  {
    id: "A-35",
    controller: AdminAuthController,
    method: "login",
    public: true,
  },
  {
    id: "A-36",
    controller: AdminAuthController,
    method: "logout",
    public: true,
  },
  {
    id: "A-37",
    controller: AdminAuthController,
    method: "me",
    roles: ["SUPER_ADMIN"],
  },
  {
    id: "A-38",
    controller: AdminVerificationController,
    method: "queue",
    roles: ["SUPER_ADMIN"],
  },
  {
    id: "A-39",
    controller: AdminVerificationController,
    method: "detail",
    roles: ["SUPER_ADMIN"],
  },
  {
    id: "A-40",
    controller: AdminVerificationController,
    method: "previewUrl",
    roles: ["SUPER_ADMIN"],
  },
  {
    id: "A-41",
    controller: AdminVerificationController,
    method: "decide",
    roles: ["SUPER_ADMIN"],
  },
  {
    id: "A-42",
    controller: AdminAnalyticsController,
    method: "dailySignups",
    roles: ["SUPER_ADMIN"],
  },
];

function controllerPath(
  controller: ExpectedAccess["controller"],
): string | undefined {
  // Nilai `PATH_METADATA` NestJS; subpath `@nestjs/common/constants` tidak
  // diekspor oleh paket sehingga konstanta ditulis eksplisit.
  return Reflect.getMetadata("path", controller) as string | undefined;
}

function metadata<T>(
  controller: ExpectedAccess["controller"],
  method: string,
  key: string,
): T | undefined {
  const handler = (controller.prototype as Record<string, unknown>)[method] as
    object | undefined;

  expect(handler, `handler ${method} tidak ditemukan`).toBeDefined();

  return (
    (Reflect.getMetadata(key, handler as object) as T | undefined) ??
    (Reflect.getMetadata(key, controller) as T | undefined)
  );
}

describe("matriks otorisasi endpoint W2", () => {
  it.each(W2_MATRIX)("$id memiliki deklarasi akses yang sesuai", (entry) => {
    const isPublic = metadata<boolean>(
      entry.controller,
      entry.method,
      IS_PUBLIC_KEY,
    );
    const roles = metadata<string[]>(entry.controller, entry.method, ROLES_KEY);
    const emailVerified = metadata<boolean>(
      entry.controller,
      entry.method,
      REQUIRE_EMAIL_VERIFIED_KEY,
    );
    const verifiedOrganizer = metadata<boolean>(
      entry.controller,
      entry.method,
      REQUIRE_VERIFIED_ORGANIZER_KEY,
    );

    expect(isPublic ?? false).toBe(entry.public ?? false);
    expect(roles ?? []).toEqual(entry.roles ?? []);
    expect(emailVerified ?? false).toBe(entry.emailVerified ?? false);
    expect(verifiedOrganizer ?? false).toBe(entry.verifiedOrganizer ?? false);
  });

  it("tidak ada rute yang sekaligus publik dan berperan", () => {
    for (const entry of W2_MATRIX) {
      const isPublic = metadata<boolean>(
        entry.controller,
        entry.method,
        IS_PUBLIC_KEY,
      );
      const roles = metadata<string[]>(
        entry.controller,
        entry.method,
        ROLES_KEY,
      );

      expect(
        Boolean(isPublic) && (roles?.length ?? 0) > 0,
        `${entry.id} tidak boleh publik sekaligus berperan`,
      ).toBe(false);
    }
  });

  it("rute admin hanya dipasang di bawah prefiks admin/", () => {
    for (const controller of [
      AdminAuthController,
      AdminAnalyticsController,
      AdminVerificationController,
    ]) {
      const path = controllerPath(controller);

      expect(path).toMatch(/^admin\//);
    }

    for (const controller of [
      AuthController,
      OrganizationsController,
      OrganizerVerificationController,
      UploadsController,
    ]) {
      const path = controllerPath(controller);

      expect(path).not.toMatch(/^admin\//);
    }
  });
});
