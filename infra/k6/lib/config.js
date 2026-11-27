/**
 * Konfigurasi bersama skrip k6 (W3-16). Semua nilai berasal dari variabel
 * lingkungan agar skrip yang sama dapat dijalankan di lokal dan staging.
 *
 * Catatan: k6 memakai awalan `K6_` untuk konfigurasinya sendiri dan tidak
 * meneruskannya ke `__ENV`, sehingga variabel runtime memakai awalan `LOAD_`.
 */

function trimSlash(value) {
  return value.replace(/\/+$/, "");
}

export const BASE_URL = trimSlash(
  __ENV.LOAD_BASE_URL || "http://localhost:4000/api/v1",
);

/** Origin web yang diizinkan `OriginGuard` untuk request non-GET. */
export const ORIGIN = __ENV.LOAD_ORIGIN || "http://localhost:3000";

/** Nama cookie sesi; staging memakai `__Host-rt_session`. */
export const COOKIE_NAME = __ENV.LOAD_COOKIE_NAME || "rt_session";

/** Rahasia JWT publik; hanya untuk lingkungan uji, jangan produksi. */
export const JWT_SECRET =
  __ENV.LOAD_JWT_SECRET || __ENV.JWT_SECRET_PUBLIC || "";

export const JWT_ISSUER = "ruang-tumbuh";
export const JWT_AUDIENCE = "web";
export const SESSION_TTL_SECONDS = Number(
  __ENV.LOAD_SESSION_TTL_SECONDS || 7 * 24 * 60 * 60,
);

export function requireJwtSecret() {
  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error(
      "LOAD_JWT_SECRET (atau JWT_SECRET_PUBLIC) wajib diisi minimal 32 karakter.",
    );
  }
}
