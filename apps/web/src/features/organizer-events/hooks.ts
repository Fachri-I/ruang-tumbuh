"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  CancelEventRequest,
  CreateEventRequest,
  OrganizerEventTab,
  UpdateEventRequest,
} from "@ruang-tumbuh/shared";
import { qk } from "@/lib/api/query-keys";
import type { OrganizerEvent } from "@/lib/types/contracts";
import {
  ORGANIZER_EVENT_PAGE_SIZE,
  cancelEvent,
  createEvent,
  deleteEvent,
  getOrganizerEvent,
  getOrganizerEvents,
  publishEvent,
  updateEvent,
} from "./api";

/**
 * A-24 untuk daftar P-12. `placeholderData` mempertahankan `counts` tab saat
 * berpindah filter agar angka tidak berkedip ke nol (FRONTEND 6.1).
 */
export function useOrganizerEvents(query: {
  tab?: OrganizerEventTab;
  page?: number;
}) {
  const page = query.page ?? 1;

  return useQuery({
    queryKey: qk.orgEvents({ tab: query.tab, page }),
    queryFn: () =>
      getOrganizerEvents({
        tab: query.tab,
        page,
        pageSize: ORGANIZER_EVENT_PAGE_SIZE,
      }),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** A-26: detail acara untuk P-13; hanya dijalankan bila `eventId` ada. */
export function useOrgEvent(eventId: string | undefined) {
  return useQuery({
    queryKey: qk.orgEvent(eventId ?? "baru"),
    queryFn: () => getOrganizerEvent(eventId as string),
    enabled: Boolean(eventId),
    staleTime: 30_000,
  });
}

function useEventCacheSync() {
  const queryClient = useQueryClient();

  return (event: OrganizerEvent) => {
    queryClient.setQueryData(qk.orgEvent(event.id), event);
    void queryClient.invalidateQueries({ queryKey: qk.orgEventsAll() });
    void queryClient.invalidateQueries({ queryKey: qk.dashboard() });
  };
}

/** A-25: draf baru; respons langsung mengisi cache detail. */
export function useCreateEvent() {
  const sync = useEventCacheSync();

  return useMutation({
    mutationFn: (input: CreateEventRequest) => createEvent(input),
    onSuccess: sync,
  });
}

/**
 * A-27: simpan draf per langkah. `eventId` menjadi variabel mutasi karena
 * draf pertama baru memperoleh id setelah A-25 selesai.
 */
export function useUpdateEvent() {
  const sync = useEventCacheSync();

  return useMutation({
    mutationFn: ({
      eventId,
      input,
    }: {
      eventId: string;
      input: UpdateEventRequest;
    }) => updateEvent(eventId, input),
    onSuccess: sync,
  });
}

/** A-28: setelah terbit, katalog publik ikut berubah sehingga
 * `catalogAll` diinvalidasi (FRONTEND 7.3).
 */
export function usePublishEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventId: string) => publishEvent(eventId),
    onSuccess: (event) => {
      queryClient.setQueryData(qk.orgEvent(event.id), event);
      void queryClient.invalidateQueries({ queryKey: qk.orgEventsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.dashboard() });
      void queryClient.invalidateQueries({ queryKey: qk.catalogAll() });
    },
  });
}

/**
 * A-29: pembatalan mengubah status acara, tetapi baris pendaftaran dan kuota
 * tidak berubah. Katalog dan detail publik ikut diinvalidasi karena status
 * `CANCELLED` tampil di P-01/P-02.
 */
export function useCancelEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      eventId,
      input,
    }: {
      eventId: string;
      input: CancelEventRequest;
    }) => cancelEvent(eventId, input),
    onSuccess: ({ event }) => {
      queryClient.setQueryData(qk.orgEvent(event.id), event);
      void queryClient.invalidateQueries({ queryKey: qk.orgEventsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.dashboard() });
      void queryClient.invalidateQueries({ queryKey: qk.catalogAll() });
      void queryClient.invalidateQueries({ queryKey: qk.event(event.id) });
    },
  });
}

/** A-30: draf terhapus hilang dari daftar dan cache detailnya dibuang. */
export function useDeleteEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventId: string) => deleteEvent(eventId),
    onSuccess: (_result, eventId) => {
      queryClient.removeQueries({ queryKey: qk.orgEvent(eventId) });
      void queryClient.invalidateQueries({ queryKey: qk.orgEventsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.dashboard() });
    },
  });
}
