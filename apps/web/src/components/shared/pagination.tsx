"use client";

import type { PageMeta } from "@/lib/types/contracts";

export interface PaginationProps {
  meta: PageMeta;
  onPage: (page: number) => void;
  className?: string;
}

/**
 * Paginasi UIUX P-01: "Halaman X dari N" dengan tombol Sebelumnya dan
 * Berikutnya. Tombol nonaktif di batas pertama/terakhir.
 * Acuan visual: `docs/design-stitch/mahasiswa/P-01_katalog/desktop/screen.png`
 * 
 * PERUBAHAN: Port persis dari design-stitch:
 * - Previous button (disabled): bg-[#E2E8F0] text-text-subtle rounded-lg px-4 py-2 text-sm font-semibold cursor-not-allowed border-0
 * - Next button: bg-surface text-text border border-border-strong rounded-lg px-4 py-2 text-sm font-semibold hover:bg-canvas
 * - TANPA icon chevron
 */
export function Pagination({ meta, onPage, className }: PaginationProps) {
  const totalPages = Math.max(1, meta.totalPages);
  const page = Math.min(Math.max(1, meta.page), totalPages);

  return (
    <nav
      aria-label="Navigasi halaman"
      className={`flex items-center justify-center gap-4 ${className ?? ""}`}
    >
      <button
        type="button"
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        className="bg-[#E2E8F0] text-text-subtle rounded-lg px-4 py-2 text-sm font-semibold cursor-not-allowed border-0 select-none disabled:cursor-not-allowed"
      >
        Sebelumnya
      </button>
      <span className="text-sm text-text-muted font-medium select-none">
        Halaman {page} dari {totalPages}
      </span>
      <button
        type="button"
        onClick={() => onPage(page + 1)}
        disabled={page >= totalPages}
        className="bg-surface text-text border border-border-strong rounded-lg px-4 py-2 text-sm font-semibold hover:bg-canvas transition-colors select-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        Berikutnya
      </button>
    </nav>
  );
}