import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";
import type { AuthenticatedRequest } from "../auth/account.types.js";
import { API_PREFIX, notFound } from "./guard.utils.js";

const OPENAPI_PATH = `${API_PREFIX}/admin/openapi`;

/**
 * S-35: dokumentasi OpenAPI dimatikan secara default di production. Guard ini
 * dijalankan sebelum autentikasi agar rute yang mati tetap dijawab `404`
 * (bukan `401`) dan keberadaannya tidak dapat dienumerasi.
 */
@Injectable()
export class OpenApiAvailabilityGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const pathname = (request.url ?? "/").split("?")[0] ?? "/";

    const isOpenApiPath =
      pathname === OPENAPI_PATH || pathname.startsWith(`${OPENAPI_PATH}/`);

    if (isOpenApiPath && !this.config.openapiEnabled) {
      throw notFound();
    }

    return true;
  }
}
