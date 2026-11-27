import { createParamDecorator, SetMetadata } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { AccountRole } from "@ruang-tumbuh/shared";
import type { AuthenticatedRequest } from "../auth/account.types.js";

export const IS_PUBLIC_KEY = "ruang-tumbuh:isPublic";
export const ROLES_KEY = "ruang-tumbuh:roles";
export const REQUIRE_EMAIL_VERIFIED_KEY = "ruang-tumbuh:requireEmailVerified";
export const REQUIRE_VERIFIED_ORGANIZER_KEY =
  "ruang-tumbuh:requireVerifiedOrganizer";

/** Melewati seluruh guard autentikasi dan otorisasi. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Wajib dipasang eksplisit pada setiap rute non-publik (S-08). */
export const Roles = (...roles: AccountRole[]) => SetMetadata(ROLES_KEY, roles);

export const RequireEmailVerified = () =>
  SetMetadata(REQUIRE_EMAIL_VERIFIED_KEY, true);

export const RequireVerifiedOrganizer = () =>
  SetMetadata(REQUIRE_VERIFIED_ORGANIZER_KEY, true);

export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().account,
);
