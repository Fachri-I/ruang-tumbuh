/** Kerangka P-02: poster 16:9, judul, info, dan kartu pendaftaran (UIUX 5) — persis design-stitch. */
export function EventDetailSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Memuat detail acara…</span>

      <div
        aria-hidden="true"
        className="flex flex-col gap-[var(--space-8)] lg:flex-row lg:items-start"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <div className="aspect-video w-full animate-pulse rounded-xl bg-border" />
          <div className="h-6 w-28 animate-pulse rounded-full bg-border" />
          <div className="h-9 w-3/4 animate-pulse rounded bg-border" />
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
            <div className="h-4 w-1/3 animate-pulse rounded bg-border" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-border" />
            <div className="h-4 w-2/5 animate-pulse rounded bg-border" />
          </div>
          <div className="mt-4 flex flex-col gap-4">
            <div className="h-7 w-44 animate-pulse rounded bg-border" />
            <div className="h-4 w-full animate-pulse rounded bg-border" />
            <div className="h-4 w-11/12 animate-pulse rounded bg-border" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-border" />
          </div>
        </div>

        <div className="flex w-full flex-col gap-6 rounded-xl border border-border bg-surface p-6 lg:w-[360px] lg:shrink-0">
          <div className="h-6 w-32 animate-pulse rounded bg-border" />
          <div className="h-2.5 w-full animate-pulse rounded-full bg-slate-100" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-border" />
          <div className="h-11 w-full animate-pulse rounded-xl bg-border" />
        </div>
      </div>
    </div>
  );
}
