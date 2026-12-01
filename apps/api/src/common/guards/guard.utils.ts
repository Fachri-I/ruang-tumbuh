import { HttpStatus } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { DomainError } from "../errors/domain-error.js";
import { IS_PUBLIC_KEY } from "../decorators/auth.decorators.js";

/**
 * Dedicated header for admin host identification that reverse proxies
 * (Railway, Cloudflare, Vercel) do not rewrite. Used alongside
 * x-forwarded-host for compatibility with local/dev loopback proxy.
 */
export const ADMIN_HOST_HEADER = "x-rt-host";

export const API_PREFIX = "/api/v1";

export function isPublicRoute(
  reflector: Reflector,
  context: ExecutionContext,
): boolean {
  return (
    reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]) === true
  );
}

export function unauthenticated(): DomainError {
  return new DomainError(
    "UNAUTHENTICATED",
    HttpStatus.UNAUTHORIZED,
    "Sesi tidak valid atau telah berakhir.",
  );
}

export function forbidden(): DomainError {
  return new DomainError(
    "FORBIDDEN",
    HttpStatus.FORBIDDEN,
    "Anda tidak memiliki akses ke sumber daya ini.",
  );
}

export function notFound(): DomainError {
  return new DomainError(
    "NOT_FOUND",
    HttpStatus.NOT_FOUND,
    "Sumber daya tidak ditemukan.",
  );
}

export function emailNotVerified(): DomainError {
  return new DomainError(
    "EMAIL_NOT_VERIFIED",
    HttpStatus.FORBIDDEN,
    "Verifikasi email Anda terlebih dahulu.",
  );
}

/**
 * Mengekstrak nama host dari request. Memprioritaskan header `x-rt-host`
 * (dedicated, tidak ditulis ulang proxy) lalu `x-forwarded-host`.
 * Port dan trailing dot dibuang agar cocok dengan `ADMIN_HOST`.
 */
export function extractRequestHostname(request: {
  hostname?: string;
  headers?: Record<string, unknown>;
}): string | undefined {
  // Prefer dedicated header that reverse proxies do not rewrite
  const rtHost = request.headers?.[ADMIN_HOST_HEADER];
  if (typeof rtHost === "string" && rtHost.trim()) {
    return rtHost.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  }

  const forwarded = request.headers?.["x-forwarded-host"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
    }
  }

  return request.hostname?.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
}

export function organizerNotApproved(): DomainError {
  return new DomainError(
    "ORGANIZER_NOT_APPROVED",
    HttpStatus.FORBIDDEN,
    "Organisasi Anda belum diverifikasi.",
  );
}
