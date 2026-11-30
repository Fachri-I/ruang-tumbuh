import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import {
  APP_CONFIG,
  type AppConfig,
  resolveHostKind,
} from "../../config/app-config.js";
import type { AuthenticatedRequest } from "../auth/account.types.js";
import { API_PREFIX, extractRequestHostname, notFound } from "./guard.utils.js";

/**
 * Host admin hanya melayani `/admin/*` dan `/health`; host publik tidak
 * melayani `/admin/*`. Pelanggaran dijawab `404` agar keberadaan rute tidak
 * dapat dienumerasi (3.5 nomor 7).
 */
@Injectable()
export class HostGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const hostname = extractRequestHostname(request);
    const hostKind = resolveHostKind(hostname, this.config);
    const pathname = (request.url ?? "/").split("?")[0] ?? "/";

    const isAdminPath =
      pathname === `${API_PREFIX}/admin` ||
      pathname.startsWith(`${API_PREFIX}/admin/`);
    const isHealthPath =
      pathname === `${API_PREFIX}/health` ||
      pathname.startsWith(`${API_PREFIX}/health/`);

    if (hostKind === "admin") {
      if (!isAdminPath && !isHealthPath) {
        throw notFound();
      }
      return true;
    }

    if (isAdminPath) {
      throw notFound();
    }

    return true;
  }
}
