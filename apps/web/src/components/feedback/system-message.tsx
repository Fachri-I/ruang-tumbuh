import type { ReactNode } from "react";

export interface SystemMessageProps {
  icon: ReactNode;
  title: string;
  description: string;
  /** Tombol aksi (satu atau dua) di bawah deskripsi. */
  children?: ReactNode;
}

/**
 * Kerangka halaman sistem UIUX Bagian 7: kartu 560px, ikon bulat 48px, judul
 * satu baris, satu kalimat, dan satu atau dua tombol. Tanpa angka versi atau
 * klaim fiktif.
 */
export function SystemMessage({
  icon,
  title,
  description,
  children,
}: SystemMessageProps) {
  return (
    <main
      id="main"
      className="flex min-h-[100dvh] w-full items-center justify-center bg-canvas px-[var(--space-4)] py-[var(--space-8)]"
    >
      <section className="flex w-full max-w-[560px] flex-col items-center rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] text-center shadow-sm">
        <span
          aria-hidden="true"
          className="mb-[var(--space-4)] flex size-12 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-primary-ink"
        >
          {icon}
        </span>
        <h1 className="mb-[var(--space-2)] text-h2 font-extrabold text-text">
          {title}
        </h1>
        <p className="mb-[var(--space-6)] text-body text-text-muted">
          {description}
        </p>
        {children ? (
          <div className="flex w-full flex-col gap-[var(--space-3)]">
            {children}
          </div>
        ) : null}
      </section>
    </main>
  );
}
