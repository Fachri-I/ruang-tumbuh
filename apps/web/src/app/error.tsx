"use client";

import { ErrorScreen } from "@/components/feedback/system-screens";

/**
 * Error boundary 500 (UIUX halaman sistem). `reset` mencoba merender ulang
 * segmen yang gagal tanpa memuat ulang seluruh halaman.
 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorScreen onReload={reset} />;
}
