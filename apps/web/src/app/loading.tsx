import { RouteLoadingOverlay } from "@/components/ui/route-loading-overlay";

/**
 * Root Loading UI Next.js App Router
 *
 * Dibungkus dengan `<RouteLoadingOverlay />` yang terhubung ke `RouteLoadingProvider`
 * sehingga animasi tetap berjalan minimal 1 siklus penuh (3.6 detik) disertai
 * transisi fade-out lembut (300ms), bahkan ketika navigasi selesai sangat cepat (< 500ms).
 */
export default function GlobalLoading() {
  return <RouteLoadingOverlay text="Memuat Ruang Tumbuh..." />;
}
