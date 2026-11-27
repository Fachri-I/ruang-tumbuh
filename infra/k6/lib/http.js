import { ORIGIN } from "./config.js";

/** Header baca tanpa sesi. */
export function readHeaders(cookie) {
  const headers = { Accept: "application/json" };
  if (cookie) {
    headers.Cookie = cookie;
  }

  return headers;
}

/** Header mutasi: `Origin` wajib cocok allowlist (S-02). */
export function writeHeaders(cookie) {
  return {
    ...readHeaders(cookie),
    "Content-Type": "application/json",
    Origin: ORIGIN,
  };
}

/** Membaca amplop galat `{ error: { code } }` dengan aman. */
export function errorCode(response) {
  try {
    const body = response.json();
    return body && body.error ? body.error.code : null;
  } catch {
    return null;
  }
}

export function envelopeData(response) {
  try {
    const body = response.json();
    return body ? body.data : null;
  } catch {
    return null;
  }
}

export function envelopeMeta(response) {
  try {
    const body = response.json();
    return body ? body.meta : null;
  } catch {
    return null;
  }
}
