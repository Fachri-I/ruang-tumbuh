"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  RejectRegistrantRequest,
  StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";
import { qk } from "@/lib/api/query-keys";
import { isApiError } from "@/lib/api/errors";
import {
  REGISTRANT_PAGE_SIZE,
  acceptRegistrant,
  getRegistrants,
  rejectRegistrant,
} from "./api";

/**
 * A-31 untuk daftar P-14. `staleTime` 0 karena status pendaftaran dapat
 * berubah oleh penyelenggara lain; `placeholderData` menjaga angka tab tetap
 * tampil saat berpindah filter (FRONTEND 6.2).
 */
export function useRegistrants(
  eventId: string,
  query: { status?: StudentRegistrationFilter; page?: number },
) {
  const page = query.page ?? 1;

  return useQuery({
    queryKey: qk.registrants(eventId, { status: query.status, page }),
    queryFn: () =>
      getRegistrants(eventId, {
        status: query.status,
        page,
        pageSize: REGISTRANT_PAGE_SIZE,
      }),
    staleTime: 0,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}

/**
 * FRONTEND 7.3: keputusan seleksi mengubah daftar pendaftar, detail acara,
 * daftar acara (hitungan pendaftar), dan dasbor. Galat `409` pada data yang
 * dapat basi memicu refetch agar layar menampilkan kondisi terbaru.
 */
function invalidateRegistrantData(
  queryClient: QueryClient,
  eventId: string,
): void {
  void queryClient.invalidateQueries({ queryKey: qk.registrantsAll(eventId) });
  void queryClient.invalidateQueries({ queryKey: qk.orgEvent(eventId) });
  void queryClient.invalidateQueries({ queryKey: qk.orgEventsAll() });
  void queryClient.invalidateQueries({ queryKey: qk.dashboard() });
}

function refetchOnConflict(
  queryClient: QueryClient,
  eventId: string,
  error: unknown,
): void {
  if (isApiError(error) && error.status === 409) {
    invalidateRegistrantData(queryClient, eventId);
  }
}

/** A-32: Terima pendaftar; `QUOTA_FULL` dan status basi memicu refetch. */
export function useAcceptRegistrant(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (registrationId: string) =>
      acceptRegistrant(eventId, registrationId),
    onSuccess: () => invalidateRegistrantData(queryClient, eventId),
    onError: (error) => refetchOnConflict(queryClient, eventId, error),
  });
}

/** A-33: Tolak pendaftar; catatan opsional. */
export function useRejectRegistrant(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      registrationId,
      input,
    }: {
      registrationId: string;
      input: RejectRegistrantRequest;
    }) => rejectRegistrant(eventId, registrationId, input),
    onSuccess: () => invalidateRegistrantData(queryClient, eventId),
    onError: (error) => refetchOnConflict(queryClient, eventId, error),
  });
}
