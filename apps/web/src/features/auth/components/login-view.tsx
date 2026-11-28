"use client";

import Link from "next/link";
import { Alert } from "@/components/feedback/alert";
import { LoginForm } from "./login-form";
import { Building2 } from "lucide-react";

export interface LoginViewProps {
  /** `?next=` dari halaman yang membutuhkan login (P-02, guard). */
  next?: string | null;
  /** `?reason=session_expired` dipasang `handleGlobalError` (FRONTEND 6.3). */
  reason?: string | null;
}

/**
 * P-04 (design-stitch exact match): split layout dengan panel kiri gradient
 * biru + ilustrasi, panel kanan form putih.
 * Acuan visual: `docs/design-stitch/mahasiswa/P-04_login/desktop/index.html`
 *
 * Mobile: single column dengan fixed header, form di dalam card bg-surface
 * rounded-xl p-gutter shadow-sm. Tidak ada panel kiri building illustration.
 * Acuan visual: `docs/design-stitch/mahasiswa/P-04_login/mobile-375/index.html`
 */
export function LoginView({ next, reason }: LoginViewProps) {
  return (
    <main className="relative min-h-[100dvh] flex">
      {/* LEFT PANEL - Gradient blue with illustration (hidden on mobile < 900px) */ }
      <aside className="hidden lg:block relative w-1/2 min-h-[100dvh] overflow-hidden bg-gradient-to-br from-[#2F6DF2] via-[#2563EB] to-[#1D62E8] p-[56px] lg:p-[56px_64px] flex flex-col text-white">
        {/* Decorative circles */}
        <span className="absolute top-[-300px] right-[-120px] size-[520px] rounded-full border border-white/12 pointer-events-none" aria-hidden="true" />
        <span className="absolute bottom-[-480px] left-[-200px] size-[760px] rounded-full border border-white/12 pointer-events-none" aria-hidden="true" />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3 font-bold text-[22px] tracking-[-0.02em]">
          <span className="size-10 rounded-[10px] bg-white text-[#2563EB] grid place-items-center">
            <Building2 aria-hidden="true" className="size-[22px]" strokeWidth={2} />
          </span>
          RuangTumbuh
        </div>

        {/* Hero content */}
        <div className="relative z-10 flex-1 flex flex-col justify-center max-w-[460px] pt-[80px]">
          <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-white/80 mb-[14px]">
            Ruang Bertumbuh Mahasiswa
          </div>
          <h1 className="text-[48px] leading-[1.05] font-extrabold tracking-[-0.035em] mb-[22px]">
            Satu Ruang,<br />Banyak Peluang
          </h1>
          <p className="text-[17px] leading-[1.65] text-white/90">
            Temukan kegiatan terbaik, bangun pengalaman, dan siapkan karirmu bersama RuangTumbuh.
          </p>
        </div>

        {/* Decorative pills */}
        <span className="absolute bottom-[260px] left-[110px] size-14 rounded-full bg-white/22 pointer-events-none" aria-hidden="true" />
        <span className="absolute bottom-[280px] right-[150px] size-14 rounded-full bg-white/22 pointer-events-none" aria-hidden="true" />

        {/* Building illustration */}
        <svg
          className="relative z-10 w-full max-w-[440px] mx-auto block flex-none h-auto mt-auto"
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
          <path d="M160 70 L220 28 L280 70 V240 H160 Z" fill="#fff" />
          <path d="M152 76 L220 24 L288 76" fill="none" stroke="#dbeafe" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="220" cy="84" r="22" fill="#1d4ed8" />
          <path d="M214 74 V88 H226" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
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
          <path d="M198 240 V180 A22 22 0 0 1 242 180 V240 Z" fill="#1e40af" />
          <path d="M208 240 V184 A12 12 0 0 1 232 184 V240 Z" fill="#1e3a8a" />
        </svg>
      </aside>

      {/* RIGHT PANEL - Form (desktop) */}
      <section className="hidden lg:flex flex-1 flex items-center justify-center p-[48px] lg:p-[48px_56px] bg-white min-h-[100dvh]">
        <div className="w-full max-w-[440px]">
          {/* Eyebrow */}
          <div className="text-[12px] font-bold tracking-[0.08em] uppercase text-[#2563EB] mb-[8px]">
            Selamat datang kembali
          </div>

          {/* Title */}
          <h2 className="text-[32px] font-extrabold tracking-[-0.03em] text-[#0F172A] leading-[1.15]">
            Masuk ke RuangTumbuh
          </h2>

          {/* Subtitle */}
          <p className="text-[#64748B] text-[15px] mt-[10px] mb-[28px]">
            Lanjutkan perjalanan pengembangan dirimu.
          </p>

          {/* Session expired alert */}
          {reason === "session_expired" && (
            <div className="mb-4">
              <Alert tone="info">Sesi berakhir. Silakan masuk lagi.</Alert>
            </div>
          )}

          {/* Login Form */}
          <LoginForm next={next} />

          {/* Footer - Register link */}
          <p className="mt-[24px] text-center text-[14px] text-[#1E293B]">
            Belum punya akun?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[#2563EB] underline-offset-2 hover:underline"
            >
              Daftar di sini
            </Link>
          </p>
        </div>
      </section>

      {/* ============================================================
         MOBILE LAYOUT - single column, fixed header, no split panel
         ============================================================ */}
      <section className="lg:hidden flex-1 flex flex-col w-full px-gutter pt-16 pb-space-2xl bg-canvas min-h-[100dvh]">
        {/* Fixed header */}
        <header className="fixed top-0 w-full max-w-[375px] z-50 bg-canvas/80 backdrop-blur-xl pt-safe">
          <div className="h-16 px-gutter flex items-center justify-between">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shrink-0">
                <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
              </div>
              <span className="font-h3 text-h3 font-bold text-text tracking-tight truncate max-w-[150px]">
                Ruang Tumbuh
              </span>
            </div>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col w-full">
          <div className="flex flex-col w-full">
            {/* Top row: logo + demo toggle (kept minimal without demo controls) */}
            <div className="flex items-center justify-between mb-space-md">
              <div className="flex items-center gap-space-sm">
                <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shadow-sm">
                  <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
                </div>
                <span className="font-h3 text-h3 font-bold text-text tracking-tight">Ruang Tumbuh</span>
              </div>
            </div>

            {/* Login Card */}
            <div className="bg-surface rounded-xl p-gutter shadow-sm transition-all duration-300">
              <div className="mb-space-lg">
                <h1 className="font-h2 text-h2 font-bold text-text">Masuk</h1>
              </div>

              {/* Error alert */}
              {reason === "session_expired" ? (
                <div className="mb-space-md p-space-md bg-danger-bg rounded-xl flex items-center gap-space-sm">
                  <span className="material-symbols-outlined text-danger text-[20px] shrink-0">
                    error
                  </span>
                  <p className="font-small text-small text-danger font-medium">
                    Sesi berakhir. Silakan masuk lagi.
                  </p>
                </div>
              ) : null}

              <LoginForm next={next} />

              {/* Footer - Register link */}
              <div className="mt-space-lg text-center">
                <p className="font-small text-small text-text-muted">
                  Belum punya akun?{" "}
                  <Link
                    href="/signup"
                    className="font-label text-label text-primary-ink hover:underline"
                  >
                    Daftar
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </main>
      </section>
    </main>
  );
}
