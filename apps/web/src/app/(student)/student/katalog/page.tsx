import type { Metadata } from "next";

import { CatalogDashboardView } from "@/features/catalog/components/catalog-dashboard-view";

export const metadata: Metadata = {
  title: "Katalog Acara",
  description: "Temukan seminar, workshop, dan kepanitiaan kampus dari organisasi terverifikasi",
  robots: { index: false, follow: false },
};

/**
 * P-01 Dashboard: katalog acara dalam layout mahasiswa (AppShell).
 * Halaman ini dinamis: data acara dari API A-11, filter kategori dan pencarian
 * berlaku sisi klien, setiap kartu mengarah ke P-02 detail acara.
 */
export default function KatalogDashboardPage() {
  return <CatalogDashboardView />;
}
