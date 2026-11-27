"use client";

import { useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { getOrganizerProfile } from "./api";

/** A-19: profil jarang berubah, `staleTime` 5 menit (FRONTEND 6.1). */
export function useOrganizerProfile() {
  return useQuery({
    queryKey: qk.organizerProfile(),
    queryFn: getOrganizerProfile,
    staleTime: 5 * 60_000,
  });
}
