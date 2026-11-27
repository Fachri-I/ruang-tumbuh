/** Tiga kartu skeleton sesuai UIUX P-01 (state memuat). */
export function CatalogCardSkeletons() {
  return (
    <div className="grid grid-cols-1 gap-[var(--space-6)] md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="flex flex-col rounded-[var(--radius-xl)] border border-border bg-surface p-4 shadow-sm"
        >
          <div className="mb-4 aspect-video w-full animate-pulse rounded-lg bg-border" />
          <div className="mb-2 h-5 w-20 animate-pulse rounded-full bg-border" />
          <div className="mb-1 h-4 w-3/4 animate-pulse rounded bg-border" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-border" />
          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
            <div className="h-3 w-full animate-pulse rounded bg-border" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-border" />
          </div>
          <div className="mt-4 h-1.5 w-full animate-pulse rounded-full bg-border" />
        </div>
      ))}
    </div>
  );
}

/**
 * Kerangka halaman saat `loading.tsx` aktif. Struktur kepala halaman ikut
 * ditampilkan agar tata letak tidak melompat ketika data siap.
 * Match design-stitch P-01 intro section.
 */
export function CatalogSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Memuat kegiatan…</span>
      <div aria-hidden="true">
        {/* Intro skeleton matching Stitch */}
        <section className="flex flex-col items-start pt-2">
          <p className="h-4 w-32 animate-pulse rounded bg-border" />
          <p className="mt-2 h-7 w-72 animate-pulse rounded bg-border" />
          <p className="mt-2 h-4 w-80 animate-pulse rounded bg-border" />
        </section>
        <div className="mt-8 mb-6 flex items-center justify-between">
          <div className="h-7 w-44 animate-pulse rounded bg-border" />
          <div className="h-4 w-32 animate-pulse rounded bg-border" />
        </div>
        <CatalogCardSkeletons />
      </div>
    </div>
  );
}