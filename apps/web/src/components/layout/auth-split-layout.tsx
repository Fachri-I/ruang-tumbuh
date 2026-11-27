import Link from "next/link";
import type { ReactNode } from "react";

export interface AuthSplitLayoutProps {
  /** `admin` menampilkan penanda host admin (P-18). */
  variant?: "public" | "admin";
  /** Variant panel kiri: `simple` untuk P-03, P-04, P-05, P-06; `building` untuk P-07; `admin` untuk P-18. */
  leftPanel?: "simple" | "building" | "admin";
  /** Tampilkan tombol back di mobile header (P-06, P-07). */
  showBackButton?: boolean;
  children: ReactNode;
}

/**
 * FRONTEND 5.1: Panel merek kiri selebar 50% pada ≥ 900px (design-stitch breakpoint),
 * formulir kanan berlatar putih. Di mobile panel diganti header merek tetap dengan logo
 * dan ikon person. Dipakai P-04 sampai P-07 dan P-18.
 *
 * Desain mengikuti:
 * - Simple (P-04, P-05, P-06): `docs/design-stitch/mahasiswa/P-04_login/desktop/index.html`
 *   dan `docs/design-stitch/mahasiswa/P-05_verifikasi-email/desktop/index.html`
 * - Building (P-07): `docs/design-stitch/mahasiswa/P-07_reset-kata-sandi/desktop/index.html`
 * - Admin (P-18): mirip building tapi heading "Kelola verifikasi penyelenggara"
 */
export function AuthSplitLayout({
  variant = "public",
  leftPanel = "simple",
  showBackButton = false,
  children,
}: AuthSplitLayoutProps) {
  // Admin variant otomatis menggunakan leftPanel admin
  const effectiveLeftPanel = variant === "admin" ? "admin" : leftPanel;

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-canvas">
      {/* ===== MOBILE: Fixed Header (matches design-stitch) ===== */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-canvas/80 backdrop-blur-xl border-b border-border lg:hidden">
        <div className="h-16 px-gutter flex items-center justify-between">
          <div className="flex items-center gap-space-sm">
            {showBackButton && (
              <button
                aria-label="Kembali"
                className="w-11 h-11 -ml-space-xs flex items-center justify-center text-text hover:text-primary transition-colors"
                onClick={() => history.back()}
                type="button"
              >
                <span className="material-symbols-outlined text-[22px]">arrow_back</span>
              </button>
            )}
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
                <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
              </div>
              <span className="font-h4 text-h4 font-bold text-text tracking-tight">Ruang Tumbuh</span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
          </div>
        </div>
      </header>

      {/* ===== DESKTOP: Split Layout (≥ 900px breakpoint) ===== */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-[100dvh] pt-16 lg:pt-0">
        {/* LEFT PANEL - Hidden on mobile < 900px */}
        <aside className="hidden lg:flex lg:w-1/2 lg:min-h-[100dvh] shrink-0 relative overflow-hidden flex-col">
          {effectiveLeftPanel === "simple" ? (
            <>
              {/* Background: Solid #2563EB */}
              <div className="absolute inset-0 bg-[#2563EB]" aria-hidden="true" />
              
              {/* Decorative Ambient Glow Circles */}
              <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none" aria-hidden="true" />
              <div className="absolute -bottom-32 -right-32 w-[32rem] h-[32rem] rounded-full bg-blue-400/20 blur-3xl pointer-events-none" aria-hidden="true" />

              {/* Content */}
              <div className="relative z-10 flex flex-col justify-between p-12 lg:p-16 text-white h-full">
                {/* Top: Logo Ruang Tumbuh */}
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-sm">
                    <span className="font-display font-extrabold text-[#2563EB] text-lg leading-none">R</span>
                  </div>
                  <span className="font-display font-bold text-white text-xl tracking-tight">Ruang Tumbuh</span>
                </div>

                {/* Center: Hero Headline Display */}
                <div className="relative z-10 my-auto py-12 max-w-lg">
                  <h1 className="font-display text-white text-[36px] leading-[44px] font-extrabold tracking-[-0.02em]">
                    Tumbuh bersama kegiatan kampus
                  </h1>
                </div>

                {/* Bottom: Copyright / Legal */}
                <div className="relative z-10">
                  <p className="font-body text-white/80 text-sm">
                    © Ruang Tumbuh. Platform kegiatan kampus terpadu.
                  </p>
                </div>
              </div>
            </>
          ) : effectiveLeftPanel === "building" ? (
            <>
              {/* LEFT PANEL VARIANT: Building (P-07) */}
              {/* Background: primary-container with gradient circles */}
              <div className="absolute inset-0 bg-primary-container" aria-hidden="true" />
              <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-on-primary/10 blur-3xl" aria-hidden="true" />
              <div className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-primary-hover/40 blur-2xl" aria-hidden="true" />

              {/* Content */}
              <div className="relative z-10 flex flex-col justify-between p-8 lg:p-14 text-on-primary h-full">
                {/* Top Branding */}
                <div className="flex items-center gap-3.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface shadow-sm">
                    <span className="font-display font-extrabold text-h3 text-primary-container leading-none">R</span>
                  </div>
                  <span className="font-h2 text-h3 font-bold tracking-tight text-on-primary">Ruang Tumbuh</span>
                </div>

                {/* Mid Display Headline */}
                <div className="relative z-10 my-16 lg:my-0 max-w-md">
                  <h2 className="font-display text-display font-extrabold text-on-primary tracking-tight leading-[44px]">
                    Tumbuh bersama kegiatan kampus
                  </h2>
                </div>

                {/* Bottom Meta */}
                <div className="relative z-10">
                  <p className="font-body text-small text-on-primary/80">
                    © Ruang Tumbuh. Platform kegiatan kampus terpadu.
                  </p>
                </div>

                {/* Building Illustration SVG */}
                <svg
                  className="relative z-10 w-full max-w-[440px] mx-auto mt-auto block"
                  viewBox="0 0 440 240"
                  preserveAspectRatio="xMidYMax meet"
                  aria-hidden="true"
                >
                  <rect x="36" y="150" width="8" height="90" rx="4" fill="#93c5fd" />
                  <rect x="396" y="150" width="8" height="90" rx="4" fill="#93c5fd" />
                  <circle cx="58" cy="108" r="46" fill="#84cc16" />
                  <circle cx="50" cy="100" r="34" fill="#a3e635" />
                  <circle cx="384" cy="108" r="46" fill="#84cc16" />
                  <circle cx="392" cy="100" r="34" fill="#a3e635" />
                  <rect x="76" y="120" width="288" height="120" rx="8" fill="#eff6ff" />
                  <g fill="#93c5fd">
                    <rect x="92" y="136" width="14" height="14" rx="2" />
                    <rect x="116" y="136" width="14" height="14" rx="2" />
                    <rect x="140" y="136" width="14" height="14" rx="2" />
                    <rect x="92" y="164" width="14" height="14" rx="2" />
                    <rect x="116" y="164" width="14" height="14" rx="2" />
                    <rect x="140" y="164" width="14" height="14" rx="2" />
                    <rect x="92" y="192" width="14" height="14" rx="2" />
                    <rect x="116" y="192" width="14" height="14" rx="2" />
                    <rect x="140" y="192" width="14" height="14" rx="2" />
                    <rect x="286" y="136" width="14" height="14" rx="2" />
                    <rect x="310" y="136" width="14" height="14" rx="2" />
                    <rect x="334" y="136" width="14" height="14" rx="2" />
                    <rect x="286" y="164" width="14" height="14" rx="2" />
                    <rect x="310" y="164" width="14" height="14" rx="2" />
                    <rect x="334" y="164" width="14" height="14" rx="2" />
                    <rect x="286" y="192" width="14" height="14" rx="2" />
                    <rect x="310" y="192" width="14" height="14" rx="2" />
                    <rect x="334" y="192" width="14" height="14" rx="2" />
                  </g>
                  <path d="M160 70 220 28l60 42v170H160z" fill="#fff" />
                  <path d="M152 76 220 24l68 52" fill="none" stroke="#dbeafe" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="220" cy="84" r="22" fill="#1d4ed8" />
                  <path d="M214 74v14h12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                  <g fill="#60a5fa">
                    <circle cx="180" cy="124" r="3.5" />
                    <circle cx="192" cy="124" r="3.5" />
                    <circle cx="204" cy="124" r="3.5" />
                    <circle cx="216" cy="124" r="3.5" />
                    <circle cx="228" cy="124" r="3.5" />
                    <circle cx="240" cy="124" r="3.5" />
                    <circle cx="252" cy="124" r="3.5" />
                    <circle cx="264" cy="124" r="3.5" />
                  </g>
                  <path d="M198 240v-60a22 22 0 0 1 44 0v60z" fill="#1e40af" />
                  <path d="M208 240v-56a12 12 0 0 1 24 0v56z" fill="#1e3a8a" />
                </svg>
              </div>
            </>
          ) : (
            <>
              {/* LEFT PANEL VARIANT: Admin (P-18) - mirip building tapi heading berbeda */}
              {/* Background: primary-container with gradient circles */}
              <div className="absolute inset-0 bg-primary-container" aria-hidden="true" />
              <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-on-primary/10 blur-3xl" aria-hidden="true" />
              <div className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-primary-hover/40 blur-2xl" aria-hidden="true" />

              {/* Content */}
              <div className="relative z-10 flex flex-col justify-between p-8 lg:p-14 text-on-primary h-full">
                {/* Top Branding */}
                <div className="flex items-center gap-3.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface shadow-sm">
                    <span className="font-display font-extrabold text-h3 text-primary-container leading-none">R</span>
                  </div>
                  <span className="font-h2 text-h3 font-bold tracking-tight text-on-primary">Ruang Tumbuh</span>
                </div>

                {/* Mid Display Headline - Admin variant */}
                <div className="relative z-10 my-16 lg:my-0 max-w-md">
                  <h2 className="font-display text-display font-extrabold text-on-primary tracking-tight leading-[44px]">
                    Kelola verifikasi penyelenggara
                  </h2>
                </div>

                {/* Bottom Meta */}
                <div className="relative z-10 flex flex-col gap-2">
                  <p className="font-body text-small text-on-primary/80">
                    © Ruang Tumbuh. Platform kegiatan kampus terpadu.
                  </p>
                  <p className="font-body text-small text-on-primary/60">
                    Portal Akses Super Admin
                  </p>
                </div>

                {/* Building Illustration SVG */}
                <svg
                  className="relative z-10 w-full max-w-[440px] mx-auto mt-auto block"
                  viewBox="0 0 440 240"
                  preserveAspectRatio="xMidYMax meet"
                  aria-hidden="true"
                >
                  <rect x="36" y="150" width="8" height="90" rx="4" fill="#93c5fd" />
                  <rect x="396" y="150" width="8" height="90" rx="4" fill="#93c5fd" />
                  <circle cx="58" cy="108" r="46" fill="#84cc16" />
                  <circle cx="50" cy="100" r="34" fill="#a3e635" />
                  <circle cx="384" cy="108" r="46" fill="#84cc16" />
                  <circle cx="392" cy="100" r="34" fill="#a3e635" />
                  <rect x="76" y="120" width="288" height="120" rx="8" fill="#eff6ff" />
                  <g fill="#93c5fd">
                    <rect x="92" y="136" width="14" height="14" rx="2" />
                    <rect x="116" y="136" width="14" height="14" rx="2" />
                    <rect x="140" y="136" width="14" height="14" rx="2" />
                    <rect x="92" y="164" width="14" height="14" rx="2" />
                    <rect x="116" y="164" width="14" height="14" rx="2" />
                    <rect x="140" y="164" width="14" height="14" rx="2" />
                    <rect x="92" y="192" width="14" height="14" rx="2" />
                    <rect x="116" y="192" width="14" height="14" rx="2" />
                    <rect x="140" y="192" width="14" height="14" rx="2" />
                    <rect x="286" y="136" width="14" height="14" rx="2" />
                    <rect x="310" y="136" width="14" height="14" rx="2" />
                    <rect x="334" y="136" width="14" height="14" rx="2" />
                    <rect x="286" y="164" width="14" height="14" rx="2" />
                    <rect x="310" y="164" width="14" height="14" rx="2" />
                    <rect x="334" y="164" width="14" height="14" rx="2" />
                    <rect x="286" y="192" width="14" height="14" rx="2" />
                    <rect x="310" y="192" width="14" height="14" rx="2" />
                    <rect x="334" y="192" width="14" height="14" rx="2" />
                  </g>
                  <path d="M160 70 220 28l60 42v170H160z" fill="#fff" />
                  <path d="M152 76 220 24l68 52" fill="none" stroke="#dbeafe" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="220" cy="84" r="22" fill="#1d4ed8" />
                  <path d="M214 74v14h12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                  <g fill="#60a5fa">
                    <circle cx="180" cy="124" r="3.5" />
                    <circle cx="192" cy="124" r="3.5" />
                    <circle cx="204" cy="124" r="3.5" />
                    <circle cx="216" cy="124" r="3.5" />
                    <circle cx="228" cy="124" r="3.5" />
                    <circle cx="240" cy="124" r="3.5" />
                    <circle cx="252" cy="124" r="3.5" />
                    <circle cx="264" cy="124" r="3.5" />
                  </g>
                  <path d="M198 240v-60a22 22 0 0 1 44 0v60z" fill="#1e40af" />
                  <path d="M208 240v-56a12 12 0 0 1 24 0v56z" fill="#1e3a8a" />
                </svg>
              </div>
            </>
          )}

        </aside>

        {/* RIGHT PANEL - Form Side */}
        <section
          id="main"
          className="flex flex-1 flex-col items-center justify-start overflow-y-auto bg-white p-[var(--space-6)] md:p-[var(--space-8)] lg:justify-center lg:p-[48px_56px] lg:min-h-[100dvh]"
        >
          {/* Mobile Brand Header (shown on mobile, hidden on desktop) */}
          <div className="mb-[var(--space-8)] flex w-full max-w-[420px] items-center gap-[var(--space-3)] lg:hidden">
            {showBackButton && (
              <button
                aria-label="Kembali"
                className="w-11 h-11 -ml-space-xs flex items-center justify-center text-text hover:text-primary transition-colors"
                onClick={() => history.back()}
                type="button"
              >
                <span className="material-symbols-outlined text-[22px]">arrow_back</span>
              </button>
            )}
            <span
              aria-hidden="true"
              className="flex size-8 items-center justify-center rounded-[var(--radius-md)] bg-primary-container text-h4 font-bold text-on-primary"
            >
              R
            </span>
            <Link href="/" className="text-h3 font-bold tracking-tight text-text">
              Ruang Tumbuh
            </Link>
          </div>

          <div className="w-full max-w-[420px]">
            {variant === "admin" ? (
              <p className="mb-[var(--space-3)] inline-flex items-center gap-[var(--space-2)] rounded-[var(--radius-full)] border border-border bg-surface px-[var(--space-3)] py-[var(--space-1)] text-label font-semibold text-text-muted">
                <span className="material-symbols-outlined text-primary-ink text-[16px]" aria-hidden="true">verified</span>
                Host admin
              </p>
            ) : null}
            {children}
          </div>
        </section>
      </main>
    </div>
  );
}