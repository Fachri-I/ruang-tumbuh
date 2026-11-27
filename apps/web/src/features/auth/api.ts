import type {
  Account,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  OrganizerSignupRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
  StudentSignupRequest,
  TokenAccountType,
  VerifyEmailRequest,
} from "@ruang-tumbuh/shared";
import { apiFetch } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";

/** Respons A-01/A-02 (DESIGN_PLAN 3.8.3): tanpa cookie sesi. */
export interface SignupResponse {
  email: string;
  accountType: "STUDENT" | "ORGANIZER";
  emailVerificationSent: boolean;
}

export async function signupStudent(
  input: StudentSignupRequest,
): Promise<SignupResponse> {
  const { data } = await apiFetch<SignupResponse>("/auth/signup/student", {
    method: "POST",
    body: input,
  });

  return data;
}

export async function signupOrganizer(
  input: OrganizerSignupRequest,
): Promise<SignupResponse> {
  const { data } = await apiFetch<SignupResponse>("/auth/signup/organizer", {
    method: "POST",
    body: input,
  });

  return data;
}

/** Respons A-03: jenis akun yang diverifikasi; tidak membuat sesi. */
export interface VerifyEmailResponse {
  accountType: TokenAccountType;
  verified: true;
}

/** Respons A-04: pesan seragam untuk semua email (anti-enumerasi). */
export interface ResendVerificationResponse {
  message: string;
}

export async function verifyEmail(
  input: VerifyEmailRequest,
): Promise<VerifyEmailResponse> {
  const { data } = await apiFetch<VerifyEmailResponse>("/auth/verify-email", {
    method: "POST",
    body: input,
  });

  return data;
}

export async function resendVerification(
  input: ResendVerificationRequest,
): Promise<ResendVerificationResponse> {
  const { data } = await apiFetch<ResendVerificationResponse>(
    "/auth/resend-verification",
    { method: "POST", body: input },
  );

  return data;
}

/** Respons A-05: akun sesi baru; cookie dipasang API (`Set-Cookie`). */
export interface LoginResponse {
  account: Account;
}

/**
 * A-05: server menentukan jenis akun dari email. Galat `401
 * INVALID_CREDENTIALS` dan `429 RATE_LIMITED` ditangani form login.
 */
export async function login(input: LoginRequest): Promise<Account> {
  const { data } = await apiFetch<LoginResponse>("/auth/login", {
    method: "POST",
    body: input,
  });

  return data.account;
}

/**
 * A-06: idempoten. Cookie sesi dihapus API; Frontend membuang cache sesi.
 */
export async function logout(): Promise<void> {
  await apiFetch<void>("/auth/logout", { method: "POST" });
}

/**
 * A-07: `null` bila cookie tidak ada/kedaluwarsa (`401`) atau jenis akun
 * tidak sah untuk host ini (`403`), sehingga header publik tidak memicu
 * pengalihan sesi berakhir. Galat lain tetap dilempar.
 */
export async function getMe(): Promise<Account | null> {
  try {
    const { data } = await apiFetch<Account>("/auth/me");

    return data;
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      return null;
    }

    throw error;
  }
}

/** Respons A-08: pesan seragam untuk email terdaftar dan tidak. */
export interface ForgotPasswordResponse {
  message: string;
}

/** Respons A-09: token terpakai; tidak membuat sesi baru. */
export interface ResetPasswordResponse {
  reset: true;
}

export async function forgotPassword(
  input: ForgotPasswordRequest,
): Promise<ForgotPasswordResponse> {
  const { data } = await apiFetch<ForgotPasswordResponse>(
    "/auth/forgot-password",
    { method: "POST", body: input },
  );

  return data;
}

export async function resetPassword(
  input: ResetPasswordRequest,
): Promise<ResetPasswordResponse> {
  const { data } = await apiFetch<ResetPasswordResponse>(
    "/auth/reset-password",
    { method: "POST", body: input },
  );

  return data;
}

/** Respons A-10: sesi ini tetap berlaku lewat cookie baru dari API. */
export interface ChangePasswordResponse {
  changed: true;
}

/**
 * A-10: mengubah kata sandi akun yang sedang masuk. `422
 * CURRENT_PASSWORD_INCORRECT` dipetakan ke field `currentPassword` oleh
 * `applyServerErrors`; sesi lain dicabut API lewat `password_changed_at`.
 */
export async function changePassword(
  input: ChangePasswordRequest,
): Promise<ChangePasswordResponse> {
  const { data } = await apiFetch<ChangePasswordResponse>(
    "/auth/change-password",
    { method: "POST", body: input },
  );

  return data;
}
