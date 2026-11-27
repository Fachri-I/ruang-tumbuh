import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthenticatedRequest } from "../auth/account.types.js";
import { REQUIRE_EMAIL_VERIFIED_KEY } from "../decorators/auth.decorators.js";
import { emailNotVerified, isPublicRoute } from "./guard.utils.js";

/**
 * Hanya rute yang ditandai `@RequireEmailVerified()` yang memeriksa status
 * email. Status dibaca dari akun hasil query database.
 */
@Injectable()
export class EmailVerifiedGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (isPublicRoute(this.reflector, context)) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_EMAIL_VERIFIED_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.account?.emailVerified) {
      throw emailNotVerified();
    }

    return true;
  }
}
