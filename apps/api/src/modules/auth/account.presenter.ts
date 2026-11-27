import {
  deriveVerificationState,
  type AccountRole,
  type DisplayVerificationState,
} from "@ruang-tumbuh/shared";
import type {
  AuthenticatedAccount,
  SessionAccountType,
} from "../../common/auth/account.types.js";

/** Objek kontrak `Account` (DESIGN_PLAN 3.8.3). */
export interface AccountDto {
  id: string;
  accountType: SessionAccountType;
  role: AccountRole;
  email: string;
  displayName: string;
  emailVerified: boolean;
  verificationState: DisplayVerificationState | null;
  homePath: string;
}

function homePathFor(account: AuthenticatedAccount): string {
  if (account.accountType === "STUDENT") {
    return "/student/registrations";
  }

  if (account.accountType === "ORGANIZER") {
    return account.verificationStatus === "APPROVED"
      ? "/organizer"
      : "/organizer/verification";
  }

  return "/";
}

/**
 * Presenter eksplisit agar `password_hash`, `deleted_at`, dan kolom internal
 * lain tidak pernah ikut ke respons (BACKEND 11).
 */
export function toAccountDto(account: AuthenticatedAccount): AccountDto {
  return {
    id: account.id,
    accountType: account.accountType,
    role: account.role,
    email: account.email,
    displayName: account.displayName,
    emailVerified: account.emailVerified,
    verificationState:
      account.accountType === "ORGANIZER"
        ? deriveVerificationState(
            account.verificationStatus,
            account.hasSubmission,
          )
        : null,
    homePath: homePathFor(account),
  };
}
