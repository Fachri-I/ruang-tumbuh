import { CatalogDashboardView } from "@/features/catalog/components/catalog-dashboard-view";

/**
 * Halaman Katalog eksplisit (`/student/katalog`).
 * Sama dengan dashboard `/student` tapi dengan URL eksplisit untuk navigasi.
 * Design: P-01_katalog-dashboard (mobile-375).
 */
export default function KatalogDashboardPage() {
  return (
    <div className="flex flex-col h-full">
      {/* Desktop header - sticky at top-16 (below AppShell header) */}
      <header className="px-4 pt-4 pb-6 md:px-6 md:pt-5 md:pb-8 border-b border-border bg-surface sticky top-0 lg:top-16 z-40 shrink-0">
        <div className="mx-auto max-w-[1200px]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary-soft text-primary-ink font-micro text-micro">
                  NEW
                </span>
                <span className="font-label text-label uppercase text-text-subtle tracking-wider">
                  Aktivitas Mahasiswa
                </span>
              </div>
              <h1 className="font-h1 text-h1 text-text font-bold tracking-tight">
                Katalog Acara Kampus
              </h1>
              <p className="font-body text-body text-text-muted max-w-xl">
                Temukan seminar, workshop, dan kepanitiaan untuk mengembangkan potensimu.
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col min-h-0" id="main" role="main">
        <CatalogDashboardView hideHeader hideBottomNav={false} />
      </main>
    </div>
  );
}