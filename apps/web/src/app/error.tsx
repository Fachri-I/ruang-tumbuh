"use client";

import { ErrorScreen } from "@/components/feedback/system-screens";
import { SystemHeader } from "@/components/layout/system-header";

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
  return (
    <>
      <SystemHeader />
      <main className="flex-1 flex flex-col relative w-full pt-14 pb-safe bg-canvas min-h-screen">
        <ErrorScreen onReload={reset} />
      </main>
    </>
  );
}