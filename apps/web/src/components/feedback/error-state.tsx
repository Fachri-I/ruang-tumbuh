"use client";

import { RotateCw, TriangleExclamationPoint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ErrorStateProps {
  /**
   * Bentuk struktural `ApiError` agar Server Component dapat meneruskan
   * `message`/`requestId` tanpa menyerialkan instance kelas.
   */
  error: { message: string; requestId?: string };
  /** Bila diisi, tombol "Coba lagi" ditampilkan. */
  onRetry?: () => void;
  className?: string;
}

/**
 * Keadaan gagal memuat data. Menampilkan pesan dari amplop galat API dan
 * `requestId` agar pengguna dapat melaporkan insiden (FRONTEND 5.1).
 */
export function ErrorState({ error, onRetry, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "mx-auto flex w-full max-w-[560px] flex-col items-center rounded-[var(--radius-xl)] border border-danger-border bg-danger-bg p-[var(--space-6)] text-center",
        className,
      )}
    >
      <TriangleExclamationPoint
        aria-hidden="true"
        className="mb-[var(--space-3)] size-6 text-danger-ink"
        strokeWidth={1.75}
      />
      <p className="text-h4 font-semibold text-danger-ink">Gagal memuat data</p>
      <p className="mt-[var(--space-1)] text-body text-text-muted">
        {error.message}
      </p>
      {error.requestId ? (
        <p className="mt-[var(--space-2)] text-micro text-text-subtle">
          Kode laporan: <span className="font-mono">{error.requestId}</span>
        </p>
      ) : null}
      {onRetry ? (
        <Button
          variant="secondary"
          className="mt-[var(--space-4)]"
          onClick={onRetry}
        >
          <RotateCw aria-hidden="true" className="size-4" />
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}
