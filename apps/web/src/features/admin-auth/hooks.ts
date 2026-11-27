"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { qk } from "@/lib/api/query-keys";
import { adminLogin, adminLogout, getAdminMe } from "./api";

/**
 * A-35: cookie admin dipasang API, lalu cache sesi admin diisi agar shell
 * admin langsung menampilkan nama tanpa menunggu A-37.
 */
export function useAdminLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: adminLogin,
    onSuccess: (account) => {
      queryClient.setQueryData(qk.adminSession(), account);
    },
  });
}

/**
 * A-36: buang seluruh cache lalu kembali ke P-18. Cookie dihapus API;
 * `onSuccess` mencegah cache dibersihkan bila permintaan gagal.
 */
export function useAdminLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: adminLogout,
    onSuccess: () => {
      queryClient.clear();
      router.push("/login");
    },
  });
}

/**
 * A-37 untuk komponen klien. `getAdminMe` mengubah `401`/`403` menjadi
 * `null` sehingga tamu tidak memicu pengalihan "sesi berakhir".
 */
export function useAdminSession() {
  return useQuery({
    queryKey: qk.adminSession(),
    queryFn: getAdminMe,
    staleTime: 5 * 60_000,
    retry: false,
  });
}
