import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  /** Satu tindakan paling banyak (FRONTEND 5.1). */
  action?: ReactNode;
  className?: string;
}

/**
 * Keadaan kosong UIUX 4: ikon dalam lingkaran, judul, satu kalimat, dan satu
 * tombol bila ada tindakan. Kartu dibatasi 560 px seperti halaman sistem.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <section
      className={cn(
        "mx-auto flex w-full max-w-[560px] flex-col items-center rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-8)] text-center shadow-sm",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="mb-[var(--space-4)] flex size-12 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-primary-ink"
      >
        {icon}
      </span>
      <h2 className="mb-[var(--space-2)] text-h3 font-bold text-text">
        {title}
      </h2>
      {description ? (
        <p className="mb-[var(--space-6)] max-w-sm text-body text-text-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-auto">{action}</div> : null}
    </section>
  );
}
