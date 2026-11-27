import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";
import type { AuthenticatedRequest } from "../auth/account.types.js";
import { forbidden } from "./guard.utils.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Semua method selain GET/HEAD/OPTIONS wajib membawa header `Origin` yang
 * cocok dengan allowlist (S-02 perlindungan CSRF).
 */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowedOrigins: Set<string>;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.allowedOrigins = new Set(
      [
        normalizeOrigin(config.webOrigin),
        normalizeOrigin(config.adminOrigin),
      ].filter((origin): origin is string => origin !== null),
    );
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const method = (request.method ?? "GET").toUpperCase();

    if (SAFE_METHODS.has(method)) {
      return true;
    }

    const header = request.headers.origin;
    const origin = typeof header === "string" ? normalizeOrigin(header) : null;

    if (!origin || !this.allowedOrigins.has(origin)) {
      throw forbidden();
    }

    return true;
  }
}
