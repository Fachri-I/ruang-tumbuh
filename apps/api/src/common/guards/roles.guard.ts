import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AccountRole } from "@ruang-tumbuh/shared";
import type { AuthenticatedRequest } from "../auth/account.types.js";
import { ROLES_KEY } from "../decorators/auth.decorators.js";
import { forbidden, isPublicRoute } from "./guard.utils.js";

/**
 * RBAC default tolak. Role dibaca dari akun hasil query database, bukan dari
 * klaim JWT atau body (S-08).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (isPublicRoute(this.reflector, context)) {
      return true;
    }

    const roles = this.reflector.getAllAndOverride<AccountRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const account = request.account;

    if (!roles || roles.length === 0 || !account) {
      throw forbidden();
    }

    if (!roles.includes(account.role)) {
      throw forbidden();
    }

    return true;
  }
}
