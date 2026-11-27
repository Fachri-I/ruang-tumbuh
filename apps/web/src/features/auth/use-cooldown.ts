"use client";

import { useEffect, useState } from "react";

/** Hitung mundur `mm:ss` untuk tombol kirim ulang (UIUX P-05). */
export function formatCountdown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;

  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

/**
 * Detik tersisa yang berkurang tiap detik. Nilai awal diisi dari `Retry-After`
 * (`ApiError.retryAfter`) atau 60 detik setelah A-04 berhasil.
 */
export function useCooldown(initial = 0) {
  const [cooldown, setCooldown] = useState(() =>
    Math.max(0, Math.ceil(initial)),
  );

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(
      () => setCooldown((current) => Math.max(0, current - 1)),
      1000,
    );

    return () => clearTimeout(timer);
  }, [cooldown]);

  return [cooldown, setCooldown] as const;
}
