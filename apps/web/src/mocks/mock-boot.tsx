"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Menyalakan service worker MSW sebelum anak dirender agar permintaan
 * pertama tidak jatuh ke jaringan. Dimuat lewat `next/dynamic` dengan
 * `ssr: false` karena `msw/browser` sengaja tidak dapat di-resolve di Node.
 */
export default function MockBoot({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void import("./browser")
      .then(({ worker }) => worker.start({ onUnhandledFrame: "bypass" }))
      .catch((error: unknown) => {
        console.error("[msw] gagal menyalakan mock API", error);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) return null;

  return <>{children}</>;
}
