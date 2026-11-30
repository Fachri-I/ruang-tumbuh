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
    <div className="flex flex-col h-full">
      {/* Page Header - persis design-stitch P-01_katalog-dashboard */}
      <header className="px-4 py-4 md:px-6 md:py-5 border-b border-border bg-surface sticky top-16 z-40 shrink-0">
        <div className="mx-auto max-w-[1200px]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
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

            {/* Semester chip */}
            <div className="flex items-center gap-2 bg-surface px-4 py-2 rounded-xl border border-border shadow-sm shrink-0">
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