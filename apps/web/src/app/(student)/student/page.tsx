"use client";

import { CatalogDashboardView } from "@/features/catalog/components/catalog-dashboard-view";

/**
 * Student Dashboard — katalog only per design-stitch P-01_katalog-dashboard.
 * Tidak ada tab, langsung menampilkan katalog acara.
 * Search & filter dikelola oleh CatalogDashboardView (uncontrolled).
 * 
 * Layout mobile mengikuti design-stitch: header sticky, konten scroll, bottom nav dari AppShell.
 * Root flex flex-col h-full agar mengisi ruang content wrapper AppShell (yang sudah flex column).
 */
export default function StudentDashboardPage() {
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
                <span className="font-label text-label uppercase text-text-subtle tracking-wider">
                  Aktivitas Mahasiswa
                </span>
              </div>
              <h1 className="font-h2 md:font-h1 text-h2 md:text-h1 text-white md:text-text font-bold tracking-tight">
                Katalog Acara Kampus
              </h1>
              <p className="font-small md:font-body text-small md:text-body text-blue-100 md:text-text-muted max-w-xl">
                Temukan seminar, workshop, dan kepanitiaan untuk mengembangkan potensimu.
              </p>
            </div>

            {/* Semester chip */}
            <div className="hidden md:flex items-center gap-2 bg-surface px-4 py-2 rounded-xl border border-border shadow-sm shrink-0">
              <span className="material-symbols-outlined text-primary-ink text-[20px]">
                calendar_month
              </span>
              <div className="flex flex-col">
                <span className="font-micro text-micro text-text-subtle uppercase">
                  Semester Aktif
                </span>
                <span className="font-label text-label text-text font-bold">
                  Ganjil 2026/2027
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content - Catalog Dashboard View (uncontrolled, renders its own search/filter) */}
      <main className="flex-1 flex flex-col min-h-0" id="main" role="main">
        <CatalogDashboardView hideBottomNav hideHeader />
      </main>
    </div>
  );
}