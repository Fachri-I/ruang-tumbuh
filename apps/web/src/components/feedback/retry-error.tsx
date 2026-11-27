"use client";

import { useRouter } from "next/navigation";
import { ErrorState } from "./error-state";

export interface RetryErrorProps {
  message: string;
  requestId?: string;
  className?: string;
}

/**
 * Keadaan gagal memuat data Server Component (P-01, P-02). Halaman server
 * hanya meneruskan `message`/`requestId`; tombol coba lagi meminta ulang data
 * server dengan `router.refresh()`.
 */
export function RetryError({ message, requestId, className }: RetryErrorProps) {
  const router = useRouter();

  return (
    <ErrorState
      error={{ message, requestId }}
      onRetry={() => router.refresh()}
      className={className}
    />
  );
}
