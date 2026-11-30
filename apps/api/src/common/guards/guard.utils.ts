import { HttpStatus } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { DomainError } from "../errors/domain-error.js";
import { IS_PUBLIC_KEY } from "../decorators/auth.decorators.js";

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
 * Mengekstrak nama host dari request. Memprioritaskan header `x-forwarded-host`
 * saat berada di balik proxy (Next.js rewrite).
 */
export function extractRequestHostname(request: {
  hostname?: string;
  headers?: Record<string, unknown>;
}): string | undefined {
  const forwarded = request.headers?.["x-forwarded-host"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0]?.trim();
  }
  return request.hostname;
}

export function organizerNotApproved(): DomainError {
  return new DomainError(
    "ORGANIZER_NOT_APPROVED",
    HttpStatus.FORBIDDEN,
    "Organisasi Anda belum diverifikasi.",
  );
}
