import type { Account, LoginRequest } from "@ruang-tumbuh/shared";
import { apiFetch } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";

/** Respons A-35: akun Super Admin; cookie admin dipasang API. */
interface AdminLoginResponse {
  account: Account;
}

/**
 * A-35: login admin hanya memeriksa tabel `admins`. Respons `401
 * INVALID_CREDENTIALS` selalu generik, dan `429` memuat `Retry-After`
 * (5 percobaan gagal per 15 menit per email).
 */
export async function adminLogin(input: LoginRequest): Promise<Account> {
  const { data } = await apiFetch<AdminLoginResponse>("/admin/auth/login", {
    method: "POST",
    body: input,
    admin: true,
  });

  return data.account;
}

/** A-36: idempoten; cookie admin dihapus API. */
export async function adminLogout(): Promise<void> {
  await apiFetch<void>("/admin/auth/logout", { method: "POST", admin: true });
}

/**
 * A-37: `null` bila cookie tidak ada/kedaluwarsa (`401`) atau bukan akun
 * admin (`403`), sehingga halaman login tidak memicu pengalihan sesi
 * berakhir. Galat lain tetap dilempar.
 */
export async function getAdminMe(): Promise<Account | null> {
  try {
    const { data } = await apiFetch<Account>("/admin/auth/me", { admin: true });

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
