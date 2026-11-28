"use client";

export function CatalogDashboardSkeleton() {
  return (
    <div className="mt-[var(--space-8)]" aria-hidden="true">
      <div className="flex flex-col gap-2 mb-8">
        <div className="h-5 w-48 animate-pulse rounded bg-[var(--border-strong)]" />
        <div className="h-4 w-64 animate-pulse rounded bg-[var(--border-strong)]" />
      </div>
      <div className="flex flex-col gap-4 mb-8">
        <div className="relative w-full">
          <div className="h-11 w-2/3 animate-pulse rounded-[var(--radius-lg)] bg-[var(--border-strong)]" />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="whitespace-nowrap px-4 py-2 rounded-full font-label text-label animate-pulse bg-[var(--border-strong)]"
            />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="rounded-xl bg-surface border border-border shadow-sm overflow-hidden flex flex-col"
          >
            <div className="relative w-full aspect-video bg-[var(--border-strong)] animate-pulse" />
            <div className="p-6 flex flex-col flex-1 justify-between gap-5">
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <div className="h-4 w-48 animate-pulse rounded bg-[var(--border-strong)]" />
                  <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--border-strong)]" />
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-20 animate-pulse rounded bg-[var(--border-strong)]" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--border-strong)]" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-32 animate-pulse rounded bg-[var(--border-strong)]" />
                    <div className="h-4 w-1/3 animate-pulse rounded bg-[var(--border-strong)]" />
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--border-strong)]" />
                  <div className="h-2 w-full animate-pulse rounded bg-[var(--border-strong)]" />
                </div>
                <button className="w-full h-11 rounded-xl bg-[var(--border-strong)] animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
