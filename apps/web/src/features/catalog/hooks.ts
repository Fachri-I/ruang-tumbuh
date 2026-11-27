"use client";

import { useQuery } from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { CATALOG_PAGE_SIZE, getCatalog, getEvent } from "./api";

/**
 * A-11 untuk `CatalogView`. Data awal di-*hydrate* dari Server Component
 * (FRONTEND 6.1) sehingga tidak ada permintaan tambahan saat pertama dibuka;
 * `staleTime` 60 detik mengikuti ISR katalog.
 */
export function useCatalog(page: number) {
  return useQuery({
    queryKey: qk.catalog({ page }),
    queryFn: () => getCatalog(page, CATALOG_PAGE_SIZE),
    staleTime: 60_000,
  });
}

/**
 * A-12 untuk `RegistrationCard`. Data detail di-*hydrate* Server Component
 * P-02 sehingga kartu langsung tampil; `refetch` dipakai setelah galat `409`
 * (`QUOTA_FULL`, `REGISTRATION_CLOSED`, `EVENT_CANCELLED`) agar kuota dan
 * status acara terbaru tampil (FRONTEND 5.3/7.3).
 */
export function useEvent(eventId: string) {
  return useQuery({
    queryKey: qk.event(eventId),
    queryFn: () => getEvent(eventId),
    staleTime: 60_000,
  });
}
