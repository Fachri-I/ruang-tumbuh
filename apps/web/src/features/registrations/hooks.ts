"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  CreateRegistrationRequest,
  StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";
import { qk } from "@/lib/api/query-keys";
import {
  REGISTRATION_PAGE_SIZE,
  cancelRegistration,
  getMyRegistrations,
  getTicket,
  registerForEvent,
} from "./api";

/**
 * A-16 untuk daftar P-08. `placeholderData` mempertahankan `counts` tab saat
 * berpindah filter agar angka tidak berkedip ke nol (FRONTEND 6.1).
 */
export function useMyRegistrations(
  query: {
    status?: StudentRegistrationFilter;
    page?: number;
  },
  enabled = true,
) {
  const page = query.page ?? 1;

  return useQuery({
    queryKey: qk.myRegistrations({ status: query.status, page }),
    queryFn: () =>
      getMyRegistrations({
        status: query.status,
        page,
        pageSize: REGISTRATION_PAGE_SIZE,
      }),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** A-17 untuk P-09; `404` ditangani sebagai state "tiket tidak ditemukan". */
export function useTicket(registrationId: string, enabled = true) {
  return useQuery({
    queryKey: qk.ticket(registrationId),
    queryFn: () => getTicket(registrationId),
    enabled,
    staleTime: 30_000,
  });
}

/**
 * A-16 dengan `eventId` untuk kartu P-02. Hanya dijalankan bila sesi adalah
 * mahasiswa (FRONTEND 5.3); elemen pertama dipakai karena satu mahasiswa
 * hanya punya satu baris per acara (baris `CANCELLED` dipulihkan A-15).
 */
export function useMyRegistrationForEvent(eventId: string, enabled: boolean) {
  return useQuery({
    queryKey: qk.myRegistrations({ eventId }),
    queryFn: () => getMyRegistrations({ eventId, pageSize: 50 }),
    select: (result) => result.data[0] ?? null,
    enabled,
    staleTime: 30_000,
  });
}

/**
 * A-15: setelah sukses, invalidasi `myRegistrations`, `event(id)`, dan
 * `catalog` (FRONTEND 7.3) agar kuota dan kartu menampilkan status terbaru.
 */
export function useRegisterForEvent(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateRegistrationRequest) =>
      registerForEvent(eventId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: qk.registrationsAll(),
      });
      void queryClient.invalidateQueries({ queryKey: qk.event(eventId) });
      void queryClient.invalidateQueries({ queryKey: qk.catalogAll() });
    },
  });
}

/**
 * A-18: invalidasi daftar pendaftaran, acara, tiket, dan katalog
 * (FRONTEND 7.3). `ticket(registrationId)` dibuang agar P-09 tidak memakai
 * data lama bila sudah pernah dibuka.
 */
export function useCancelRegistration(eventId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (registrationId: string) => cancelRegistration(registrationId),
    onSuccess: (_registration, registrationId) => {
      void queryClient.invalidateQueries({
        queryKey: qk.registrationsAll(),
      });
      void queryClient.invalidateQueries({ queryKey: qk.event(eventId) });
      void queryClient.invalidateQueries({
        queryKey: qk.ticket(registrationId),
      });
      void queryClient.invalidateQueries({ queryKey: qk.catalogAll() });
    },
  });
}
