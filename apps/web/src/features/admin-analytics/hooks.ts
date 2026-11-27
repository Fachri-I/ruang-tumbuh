"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { getDailySignups } from "./api";

/**
 * A-42: data analitik berubah perlahan; `staleTime` 60 detik. Saat rentang
 * diganti, data lama tetap tampil sampai respons baru tiba (FRONTEND 6.2).
 * Keputusan A-41 menginvalidasi awalan `qk.adminSignupsAll()`.
 */
export function useDailySignups(days: number) {
  return useQuery({
    queryKey: qk.adminSignups(days),
    queryFn: () => getDailySignups(days),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}
