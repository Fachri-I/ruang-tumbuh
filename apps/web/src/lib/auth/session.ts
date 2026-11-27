import type { Account } from "@ruang-tumbuh/shared";
import { ApiError } from "@/lib/api/errors";
import { serverFetch } from "@/lib/api/server";

/**
 * `GET /auth/me` (A-07) dan `GET /admin/auth/me` (A-37) menjawab `401
 * UNAUTHENTICATED` bila cookie tidak ada/kedaluwarsa dan `403 FORBIDDEN` bila
 * jenis akun tidak diizinkan pada host tersebut (mis. token mahasiswa di rute
 * admin). Bagi layout guard keduanya berarti "tidak ada sesi yang sah", bukan
 * kegagalan server; galat lain tetap dilempar agar `error.tsx` menampilkannya.
 */
export async function resolveSession(
  loader: () => Promise<Account>,
): Promise<Account | null> {
  try {
    return await loader();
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

/** Sesi host publik (mahasiswa/penyelenggara) dengan cookie request diteruskan. */
export async function getSession(): Promise<Account | null> {
  return resolveSession(async () => {
    const { data } = await serverFetch<Account>("/auth/me", {
      withCookies: true,
    });

    return data;
  });
}

/** Sesi host admin; `admin: true` mengirim `x-forwarded-host` host admin. */
export async function getAdminSession(): Promise<Account | null> {
  return resolveSession(async () => {
    const { data } = await serverFetch<Account>("/admin/auth/me", {
      withCookies: true,
      admin: true,
    });

    return data;
  });
}
