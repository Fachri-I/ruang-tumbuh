"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { getVerification, submitVerification } from "./api";

/** A-20: status verifikasi jarang berubah; `staleTime` 1 menit. */
export function useVerification() {
  return useQuery({
    queryKey: qk.verification(),
    queryFn: getVerification,
    staleTime: 60_000,
  });
}

/**
 * A-21: setelah pengajuan diterima, A-20 dimuat ulang dan `session`
 * diinvalidasi karena `verificationState`/`homePath` ikut berubah menjadi
 * `PENDING` (FRONTEND 7.3).
 */
export function useSubmitVerification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: submitVerification,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.verification() });
      void queryClient.invalidateQueries({ queryKey: qk.session() });
    },
  });
}
