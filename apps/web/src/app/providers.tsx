"use client";

import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api/errors";
import { MockProvider } from "@/mocks/mock-provider";
import { RouteLoadingProvider } from "@/components/ui/route-loading-overlay";

/**
 * FRONTEND 6.3: galat global dipetakan ke halaman sistem. Navigasi penuh
 * dipakai agar cache TanStack Query ikut dibuang; W4-02 mengganti tujuan
 * pengalihan ini dengan rute `/system/*` yang sebenarnya.
 */
export function handleGlobalError(error: unknown): void {
  if (!(error instanceof ApiError)) return;
  if (typeof window === "undefined") return;

  switch (error.code) {
    case "UNAUTHENTICATED":
      window.location.assign("/login?reason=session_expired");
      return;
    case "ORGANIZER_NOT_APPROVED":
      window.location.assign("/organizer/verification");
      return;
    case "SERVICE_UNAVAILABLE":
      window.location.assign("/system/maintenance");
      return;
    default:
      return;
  }
}

/**
 * FRONTEND 6.2: `staleTime` 30 detik untuk daftar dan `retry` hanya untuk
 * galat jaringan/5xx (maksimal 2 kali). Nilai 5 menit untuk `session` dan
 * profil dipasang per hook saat halaman terkait dibuat.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => handleGlobalError(error),
    }),
    mutationCache: new MutationCache({
      onError: (error) => handleGlobalError(error),
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status < 500) &&
          failureCount < 2,
      },
    },
  });
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <MockProvider>
        <RouteLoadingProvider>{children}</RouteLoadingProvider>
      </MockProvider>
    </QueryClientProvider>
  );
}
