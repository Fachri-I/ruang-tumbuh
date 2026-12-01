"use client";

/**
 * System header matching design-stitch mobile exactly:
 * - Fixed top, h-14 (56px)
 * - R logo + "Ruang Tumbuh" text
 * - User avatar (person icon in primary bg)
 * - bg-surface/80 backdrop-blur-xl with shadow
 */
export function SystemHeader() {
  return (
    <header className="fixed top-0 w-full z-50 pt-safe bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="h-14 px-gutter flex items-center justify-between">
        <div className="flex items-center">
          <img
            src="/images/logo.png"
            alt="Ruang Tumbuh"
            className="h-8 w-auto object-contain"
          />
        </div>
        <div className="flex items-center gap-space-xs">
          <span className="sr-only">System Page</span>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[18px]">
              person
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}