"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { VerificationDecisionRequest } from "@ruang-tumbuh/shared";
import { qk } from "@/lib/api/query-keys";
import { isApiError } from "@/lib/api/errors";
import {
  ADMIN_VERIFICATION_PAGE_SIZE,
  decideAdminVerification,
  getAdminVerificationDetail,
  getAdminVerificationQueue,
  requestAdminPreviewUrl,
} from "./api";
import type { AdminVerificationTab } from "./page-params";

/**
 * A-38: antrean selalu segar karena dapat berubah oleh admin lain
 * (`staleTime` 0, refetch saat fokus). `placeholderData` menjaga angka tab
 * tetap tampil ketika berpindah filter (FRONTEND 6.2).
 */
export function useAdminVerificationQueue(query: {
  status: AdminVerificationTab;
  page?: number;
}) {
  const page = query.page ?? 1;

  return useQuery({
    queryKey: qk.adminQueue({ status: query.status, page }),
    queryFn: () =>
      getAdminVerificationQueue({
        status: query.status,
        page,
        pageSize: ADMIN_VERIFICATION_PAGE_SIZE,
      }),
    staleTime: 0,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}

/** A-39: detail pengajuan; selalu segar agar status keputusan tidak basi. */
export function useAdminVerificationDetail(verificationId: string) {
  return useQuery({
    queryKey: qk.adminDetail(verificationId),
    queryFn: () => getAdminVerificationDetail(verificationId),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

/** A-40: tautan pratinjau berumur pendek, tidak di-cache. */
export function useAdminPreviewUrl() {
  return useMutation({
    mutationFn: ({
      verificationId,
      documentId,
    }: {
      verificationId: string;
      documentId: string;
    }) => requestAdminPreviewUrl(verificationId, documentId),
  });
}

/**
 * FRONTEND 7.3: keputusan mengubah antrean, detail, dan angka
 * `pendingVerifications` pada P-17. Galat `409` pada data basi juga memicu
 * refetch agar layar menampilkan kondisi terbaru ("diproses admin lain").
 */
function invalidateAdminVerificationData(
  queryClient: QueryClient,
  verificationId: string,
): void {
  void queryClient.invalidateQueries({ queryKey: qk.adminQueueAll() });
  void queryClient.invalidateQueries({
    queryKey: qk.adminDetail(verificationId),
  });
  void queryClient.invalidateQueries({ queryKey: qk.adminSignupsAll() });
}

/** A-41: setujui, tolak, atau minta dokumen tambahan. */
export function useDecideAdminVerification(verificationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: VerificationDecisionRequest) =>
      decideAdminVerification(verificationId, input),
    onSuccess: () =>
      invalidateAdminVerificationData(queryClient, verificationId),
    onError: (error) => {
      if (isApiError(error) && error.status === 409) {
        invalidateAdminVerificationData(queryClient, verificationId);
      }
    },
  });
}
