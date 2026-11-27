import type { ReactNode } from "react";
import { PublicHeader } from "@/components/layout/public-header";
import { PwaRegistrar } from "@/features/pwa/components/pwa-registrar";

/**
 * Layout publik P-01/P-02 (FRONTEND 2/3.1): header tetap 64 px, konten, dan
 * footer. Tanpa sidebar agar halaman tetap ringan dan dapat di-cache.
 * 
 * PERUBAHAN: Footer persis design-stitch:
 * - Logo R + "Ruang Tumbuh"
 * - Copyright: "© 2025 Ruang Tumbuh. Platform Kolaborasi & Pengembangan Diri."
 * - TANPA link Kebijakan Privasi
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-[var(--space-3)] focus:left-[var(--space-3)] focus:z-60 focus:rounded-[var(--radius-lg)] focus:bg-primary focus:px-[var(--space-4)] focus:py-[var(--space-2)] focus:text-body focus:font-semibold focus:text-on-primary"
      >
        Lewati ke konten utama
      </a>

      <PublicHeader />

      <div className="flex-1 pt-16">{children}</div>

      <PwaRegistrar enabled={process.env.NODE_ENV === "production"} />

      <footer className="w-full bg-surface border-t border-border mt-auto">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-lg bg-[#2563EB] flex items-center justify-center text-sm font-bold text-white shadow-sm"
            >
              R
            </span>
            <span className="text-base font-bold text-text">Ruang Tumbuh</span>
          </div>
          <p className="text-xs md:text-sm text-text-muted">© 2025 Ruang Tumbuh. Platform Kolaborasi & Pengembangan Diri.</p>
        </div>
      </footer>
    </div>
  );
}
