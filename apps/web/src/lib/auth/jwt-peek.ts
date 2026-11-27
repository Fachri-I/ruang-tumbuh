import type { Account } from "@ruang-tumbuh/shared";

/**
 * Klaim JWT yang dibaca proxy. Proxy hanya perlu membedakan jenis akun untuk
 * pengalihan kasar (FRONTEND 3.3); tanda tangan tidak diverifikasi karena
 * rahasia JWT hanya dimiliki API. Keputusan akses tetap di API dan layout
 * guard.
 */
export type PeekedAccountType = Account["accountType"];

const ACCOUNT_TYPES: readonly PeekedAccountType[] = [
  "STUDENT",
  "ORGANIZER",
  "ADMIN",
];

/** Base64url → objek JSON tanpa verifikasi tanda tangan. */
export function decodeJwtPayload(token: string): unknown {
  const segment = token.split(".")[1];

  if (!segment) return null;

  try {
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padding = (4 - (base64.length % 4)) % 4;
    const padded = base64.padEnd(base64.length + padding, "=");

    return JSON.parse(atob(padded)) as unknown;
  } catch {
    return null;
  }
}

export function peekAccountType(token: string): PeekedAccountType | null {
  const payload = decodeJwtPayload(token);

  if (typeof payload !== "object" || payload === null) return null;

  const claim = (payload as Record<string, unknown>)["account_type"];

  return ACCOUNT_TYPES.find((type) => type === claim) ?? null;
}
