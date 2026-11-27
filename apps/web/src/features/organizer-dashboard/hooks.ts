"use client";

import { useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { getOrganizerDashboard } from "./api";

/**
 * A-23: dasbor sering dibuka setelah mutasi acara; mutasi di
 * `organizer-events`/`registrants` sudah menginvalidasi `qk.dashboard()`,
 * sehingga `staleTime` 30 detik cukup (FRONTEND 6.1).
 */
export function useOrganizerDashboard() {
  return useQuery({
    queryKey: qk.dashboard(),
    queryFn: getOrganizerDashboard,
    staleTime: 30_000,
  });
}
