"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { qk } from "@/lib/api/query-keys";
import {
  changePassword,
  forgotPassword,
  getMe,
  login,
  logout,
  resendVerification,
  resetPassword,
  signupOrganizer,
  signupStudent,
  verifyEmail,
} from "./api";

/**
 * Mutasi A-01/A-02. Tidak ada cache sesi yang perlu diinvalidasi karena
 * sign up tidak membuat cookie; navigasi ke P-05 dilakukan komponen form.
 */
export function useSignupStudent() {
  return useMutation({ mutationFn: signupStudent });
}

export function useSignupOrganizer() {
  return useMutation({ mutationFn: signupOrganizer });
}

/** A-03: verifikasi token email sekali pakai. */
export function useVerifyEmail() {
  return useMutation({ mutationFn: verifyEmail });
}

/** A-04: kirim ulang tautan verifikasi (respons seragam). */
export function useResendVerification() {
  return useMutation({ mutationFn: resendVerification });
}

/**
 * A-05: cookie sesi dipasang API, lalu cache sesi langsung diisi agar header
 * dan layout guard tidak perlu menunggu `GET /auth/me` (FRONTEND 9.2).
 */
export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: login,
    onSuccess: (account) => {
      queryClient.setQueryData(qk.session(), account);
    },
  });
}

/** A-08: minta tautan reset; respons seragam (anti-enumerasi). */
export function useForgotPassword() {
  return useMutation({ mutationFn: forgotPassword });
}

/**
 * A-09: tidak membuat sesi baru. Sesi lama dicabut API lewat
 * `password_changed_at`, sehingga cache sesi dibuang (FRONTEND 9.2).
 */
export function useResetPassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: resetPassword,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: qk.session() });
    },
  });
}

/**
 * A-10: API memasang cookie sesi baru agar sesi ini tidak ikut dicabut, maka
 * cache `session` diinvalidasi (FRONTEND 7.3) tanpa mengosongkannya.
 */
export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.session() });
    },
  });
}

/**
 * A-07 untuk komponen klien (FRONTEND 7.2). Halaman publik tetap ISR, jadi
 * header memuat sesi dari klien; layout terproteksi memakai `getSession`
 * server. `getMe` mengubah `401`/`403` menjadi `null` agar tamu tidak
 * memicu pengalihan "sesi berakhir".
 */
export function useSession() {
  return useQuery({
    queryKey: qk.session(),
    queryFn: getMe,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/**
 * A-06: buang seluruh cache lalu kembali ke katalog (FRONTEND 9.2). Cookie
 * dihapus API; `onSuccess` mencegah cache dibersihkan bila permintaan gagal.
 */
export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      router.push("/");
    },
  });
}
