import type { AccountRole, VerificationStatus } from "@ruang-tumbuh/shared";

export type SessionAccountType = "STUDENT" | "ORGANIZER" | "ADMIN";

/**
 * Akun hasil pembacaan database pada setiap request terproteksi. Role dan
 * status verifikasi berasal dari tabel asal, bukan dari klaim JWT.
 */
export interface AuthenticatedAccount {
  id: string;
  accountType: SessionAccountType;
  role: AccountRole;
  email: string;
  displayName: string;
  emailVerified: boolean;
  verificationStatus: VerificationStatus | null;
  hasSubmission: boolean;
  passwordChangedAt: Date | null;
}

export interface AuthenticatedRequest {
  hostname?: string;
  url?: string;
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string | undefined>;
  account?: AuthenticatedAccount;
}

export interface SessionClaims {
  sub: string;
  account_type: SessionAccountType;
  role: AccountRole;
  iat: number;
  exp: number;
  iss: string;
  aud: string | string[];
}
