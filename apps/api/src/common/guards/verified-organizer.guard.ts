import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedRequest } from "../auth/account.types.js";
import { REQUIRE_VERIFIED_ORGANIZER_KEY } from "../decorators/auth.decorators.js";
import { isPublicRoute, organizerNotApproved } from "./guard.utils.js";

/**
 * Hanya rute yang ditandai `@RequireVerifiedOrganizer()` yang memeriksa
 * `verification_status = APPROVED`. Nilai diambil dari database, bukan JWT.
 */
@Injectable()
export class VerifiedOrganizerGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (isPublicRoute(this.reflector, context)) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_VERIFIED_ORGANIZER_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const account = request.account;

    if (
      !account ||
      account.role !== "ORGANIZER" ||
      account.verificationStatus !== "APPROVED"
    ) {
      throw organizerNotApproved();
    }

    return true;
  }
}
