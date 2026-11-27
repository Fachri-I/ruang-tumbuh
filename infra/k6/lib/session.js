import crypto from "k6/crypto";
import encoding from "k6/encoding";
import {
  COOKIE_NAME,
  JWT_AUDIENCE,
  JWT_ISSUER,
  JWT_SECRET,
  SESSION_TTL_SECONDS,
  requireJwtSecret,
} from "./config.js";

/**
 * Penerbit JWT HS256 untuk uji beban (W3-16).
 *
 * Skenario *war tiket* membutuhkan 500 sesi mahasiswa. Login 500 kali akan
 * menghabiskan waktu pada argon2 dan mengaburkan latensi A-15, sehingga sesi
 * ditandatangani langsung dengan rahasia yang sama seperti `SessionService`.
 * Guard tetap membaca akun dari database, jadi jalur otorisasi tidak dilewati.
 */

function base64Url(value) {
  return encoding.b64encode(value, "rawurl");
}

function sign(input) {
  // `binary` menghasilkan ArrayBuffer; `rawurl` membuang padding base64.
  return encoding.b64encode(
    crypto.hmac("sha256", JWT_SECRET, input, "binary"),
    "rawurl",
  );
}

export function studentSessionToken(studentId, nowSeconds = Date.now() / 1000) {
  requireJwtSecret();

  const issuedAt = Math.floor(nowSeconds);
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64Url(
    JSON.stringify({
      sub: studentId,
      account_type: "STUDENT",
      role: "STUDENT",
      iat: issuedAt,
      exp: issuedAt + SESSION_TTL_SECONDS,
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
    }),
  );
  const signingInput = `${header}.${payload}`;

  return `${signingInput}.${sign(signingInput)}`;
}

export function sessionCookie(studentId) {
  return `${COOKIE_NAME}=${studentSessionToken(studentId)}`;
}
