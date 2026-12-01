import { CatalogDashboardView } from "@/features/catalog/components/catalog-dashboard-view";

/**
 * Halaman Katalog eksplisit (`/student/katalog`).
 * Sama dengan dashboard `/student` tapi dengan URL eksplisit untuk navigasi.
 * Design: P-01_katalog-dashboard (mobile-375).
 */
export default function KatalogDashboardPage() {
  return (
    <div className="flex flex-col h-full w-full">
      {/* Page Header - Sticky curved blue on mobile, flat surface on desktop */}
      <header className="sticky top-0 z-30 w-full bg-gradient-to-r from-blue-600 via-primary to-blue-700 text-white pt-3.5 pb-4.5 px-5 rounded-b-3xl shadow-lg shadow-blue-900/15 border-b border-blue-500/20 mb-5 md:static md:bg-surface md:text-text md:border-b md:border-border md:px-6 md:py-5 md:rounded-none md:shadow-none md:mb-0 shrink-0">
        <div className="mx-auto max-w-[1200px]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="hidden md:flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary-soft text-primary-ink font-micro text-micro">
                  NEW
                </span>
                <span className="font-label text-label text-white tracking-wider">
                  Aktivitas Mahasiswa
                </span>
              </div>
              <h1 className="font-h2 md:font-h1 text-h2 md:text-h1 text-white font-semibold">
                Katalog Acara Kampus
              </h1>
              <p className="font-small md:font-body text-small md:text-body text-blue-100 md:text-white max-w-xl">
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