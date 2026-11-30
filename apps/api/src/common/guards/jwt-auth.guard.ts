import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  APP_CONFIG,
  type AppConfig,
  resolveHostKind,
} from "../../config/app-config.js";
import { AccountLoader } from "../auth/account-loader.service.js";
import type {
  AuthenticatedRequest,
  SessionAccountType,
} from "../auth/account.types.js";
import { SessionService } from "../auth/session.service.js";
import {
  extractRequestHostname,
  isPublicRoute,
  unauthenticated,
} from "./guard.utils.js";

const ACCOUNT_TYPES: readonly SessionAccountType[] = [
  "STUDENT",
  "ORGANIZER",
  "ADMIN",
];

function isAccountType(value: unknown): value is SessionAccountType {
  return (
    typeof value === "string" &&
    ACCOUNT_TYPES.includes(value as SessionAccountType)
  );
}

/**
 * Memverifikasi JWT dengan rahasia dan `aud` sesuai host, lalu membaca akun
 * dari database pada setiap request. Status verifikasi dan pencabutan sesi
 * tidak pernah diambil dari klaim yang bisa usang (S-02).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly session: SessionService,
    private readonly loader: AccountLoader,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (isPublicRoute(this.reflector, context)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const hostname = extractRequestHostname(request);
    const hostKind = resolveHostKind(hostname, this.config);
    const cookieName = this.session.cookieName(hostKind);
    const token = request.cookies?.[cookieName];

    if (!token) {
      throw unauthenticated();
    }

    const claims = await this.session.verify(token, hostKind);
    if (!claims || !isAccountType(claims.account_type) || !claims.sub) {
      throw unauthenticated();
    }

    const account = await this.loader.load(claims.account_type, claims.sub);
    if (!account) {
      throw unauthenticated();
    }

    if (
      account.passwordChangedAt &&
      claims.iat * 1000 < account.passwordChangedAt.getTime()
    ) {
      throw unauthenticated();
    }

    request.account = account;
    return true;
  }
}
