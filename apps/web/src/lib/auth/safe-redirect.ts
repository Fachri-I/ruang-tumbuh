/**
 * FRONTEND 3.5 / S-17: parameter `next` hanya diterima bila berupa path relatif
 * yang aman. Selain itu pengguna dikembalikan ke `homePath` akun.
 *
 * Ditolak: kosong, tanpa awalan `/`, `//host`, backslash, skema (`javascript:`,
 * `https:`), dan rute autentikasi (agar tidak terjadi pengalihan berulang).
 */
const AUTH_ROUTE_PATTERN =
  /^\/(login|signup|forgot-password|reset-password|verify-email)(\/|\?|$)/;

export function safeRedirect(
  next: string | null | undefined,
  fallback: string,
): string {
  if (!next) return fallback;
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//")) return fallback;
  if (next.includes("\\")) return fallback;
  if (AUTH_ROUTE_PATTERN.test(next)) return fallback;

  return next;
}
