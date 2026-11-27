"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { getStudentProfile, updateStudentProfile } from "./api";

/** A-13: profil jarang berubah, `staleTime` 5 menit (FRONTEND 6.1). */
export function useStudentProfile() {
  return useQuery({
    queryKey: qk.studentProfile(),
    queryFn: getStudentProfile,
    staleTime: 5 * 60_000,
  });
}

/**
 * A-14: respons A-14 sudah berisi profil terbaru, jadi cache profil diisi
 * langsung; `session` diinvalidasi karena `displayName` ikut berubah
 * (FRONTEND 7.3).
 */
export function useUpdateStudentProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateStudentProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(qk.studentProfile(), profile);
      void queryClient.invalidateQueries({ queryKey: qk.session() });
    },
  });
}
