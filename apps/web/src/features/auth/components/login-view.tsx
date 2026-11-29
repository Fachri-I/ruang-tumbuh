"use client";

import Link from "next/link";
import { Alert } from "@/components/feedback/alert";
import { LoginForm } from "./login-form";
import { Landmark, HelpCircle } from "lucide-react";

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
 * rounded-2xl p-space-lg shadow-sm border. Ada ilustrasi gedung kampus dekoratif.
 * Acuan visual: `docs/design-stitch/mahasiswa/P-04_login/mobile-375/index.html`
 */
export function LoginView({ next, reason }: LoginViewProps) {
  return (
    <main className="relative min-h-[100dvh] flex">
      {/* LEFT PANEL - Gradient blue with illustration (hidden on mobile < 900px) */ }
      <aside className="hidden lg:flex relative w-1/2 min-h-[100dvh] overflow-hidden bg-gradient-to-br from-[#2F6DF2] via-[#2563EB] to-[#1D62E8] p-[56px] lg:p-[56px_64px_0] flex-col text-white">
        {/* Decorative circles */ }
        <span className="absolute top-[-300px] right-[-120px] size-[520px] rounded-full border border-white/12 pointer-events-none" aria-hidden="true" />
        <span className="absolute bottom-[-480px] left-[-200px] size-[760px] rounded-full border border-white/12 pointer-events-none" aria-hidden="true" />

        {/* Logo */ }
        <div className="relative z-10 flex items-center gap-3 font-bold text-[22px] tracking-[-0.02em]">
          <span className="size-10 rounded-[10px] bg-white text-[#2563EB] grid place-items-center">
            <Landmark aria-hidden="true" className="size-[22px]" strokeWidth={2} />
          </span>
          RuangTumbuh
        </div>

        {/* Hero content */ }
        <div className="relative z-10 mt-auto mb-auto max-w-[460px] pt-[80px]">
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

        {/* Decorative pills */ }
        <span className="absolute bottom-[260px] left-[110px] w-16 h-[14px] rounded-full bg-white/22 pointer-events-none" aria-hidden="true" />
        <span className="absolute bottom-[280px] right-[150px] w-14 h-[14px] rounded-full bg-white/22 pointer-events-none" aria-hidden="true" />

        {/* Building illustration */ }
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

      {/* RIGHT PANEL - Form (desktop) */ }
      <section className="hidden lg:flex flex-1 flex items-center justify-center p-[48px] lg:p-[48px_56px] bg-white min-h-[100dvh]">
        <div className="w-full max-w-[440px]">
          {/* Eyebrow */ }
          <div className="text-[12px] font-bold tracking-[0.08em] uppercase text-[#2563EB] mb-[8px]">
            Selamat datang kembali
          </div>

          {/* Title */ }
          <h2 className="text-[32px] font-extrabold tracking-[-0.03em] text-[#0F172A] leading-[1.15]">
            Masuk ke RuangTumbuh
          </h2>

          {/* Subtitle */ }
          <p className="text-[#64748B] text-[15px] mt-[10px] mb-[28px]">
            Lanjutkan perjalanan pengembangan dirimu.
          </p>

          {/* Session expired alert */ }
          {reason === "session_expired" && (
            <div className="mb-4">
              <Alert tone="info">Sesi berakhir. Silakan masuk lagi.</Alert>
            </div>
          )}

          {/* Login Form */ }
          <LoginForm next={next} variant="desktop" />

          {/* Footer - Register link */ }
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
         Acuan visual: `docs/design-stitch/mahasiswa/P-04_login/mobile-375/index.html`
         ============================================================ */ }
      <section className="lg:hidden flex-1 flex flex-col w-full max-w-[375px] mx-auto px-gutter pt-16 pb-space-2xl bg-canvas min-h-[100dvh]">
        {/* Fixed header */ }
        <header className="fixed top-0 w-full max-w-[375px] z-50 bg-canvas/80 backdrop-blur-xl pt-safe">
          <div className="h-14 px-gutter flex items-center justify-between border-b border-border bg-canvas/90 backdrop-blur-md">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shadow-sm shrink-0">
                <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
              </div>
              <span className="font-h4 text-h4 font-bold text-text tracking-tight">
                Ruang Tumbuh
              </span>
            </div>
            <Link
              href="/bantuan"
              className="flex items-center gap-1 px-space-sm py-1 rounded-full bg-surface border border-border text-text-muted hover:text-text hover:bg-surface-container transition-all font-label text-label"
            >
              <HelpCircle className="w-3.5 h-3.5 text-text-subtle" aria-hidden="true" strokeWidth={2} />
              <span>Bantuan</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 flex flex-col w-full">
          <div className="flex flex-col w-full">
            {/* Title & Subtitle */ }
            <div className="pt-3 pb-space-md flex flex-col gap-1">
              <h1 className="font-h2 text-h2 font-bold text-text tracking-tight mt-1">
                Masuk ke Akun Anda
              </h1>
              <p className="font-small text-small text-text-muted leading-relaxed">
                Akses ribuan kegiatan kampus, seminar, workshop, dan kepanitiaan terverifikasi.
              </p>
            </div>

            {/* Decorative Campus Building Illustration */ }
            <div className="relative w-full flex items-center justify-center -mb-8 pointer-events-none select-none z-0 opacity-80">
              <svg className="w-full max-w-[340px] h-36" viewBox="0 0 340 130" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <defs>
                  <linearGradient id="skyGlow" x1="170" y1="0" x2="170" y2="130" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0.05" />
                  </linearGradient>
                  <linearGradient id="roofGrad" x1="170" y1="10" x2="170" y2="50" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.4" />
                  </linearGradient>
                </defs>

                {/* Subtle ambient glow circle behind main dome/pediment */ }
                <circle cx="170" cy="44" r="48" fill="url(#skyGlow)" />

                {/* Left Wing */ }
                <path d="M28 62L76 52V124H28V62Z" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="1.4" strokeLinejoin="round" />
                <path d="M76 52L116 58V124H76V52Z" fill="#EFF6FF" stroke="#60A5FA" strokeWidth="1.4" strokeLinejoin="round" />
                {/* Left Wing Windows */ }
                <rect x="44" y="72" width="14" height="18" rx="2.5" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.3" />
                <line x1="51" y1="72" x2="51" y2="90" stroke="#3B82F6" strokeWidth="1" strokeOpacity="0.6" />
                <rect x="44" y="98" width="14" height="18" rx="2.5" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />
                <rect x="86" y="72" width="16" height="20" rx="2.5" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.3" />
                <line x1="94" y1="72" x2="94" y2="92" stroke="#2563EB" strokeWidth="1" strokeOpacity="0.7" />
                <line x1="86" y1="82" x2="102" y2="82" stroke="#2563EB" strokeWidth="1" strokeOpacity="0.7" />
                <rect x="86" y="100" width="16" height="18" rx="2.5" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="1.2" />

                {/* Right Wing */ }
                <path d="M312 62L264 52V124H312V62Z" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="1.4" strokeLinejoin="round" />
                <path d="M264 52L224 58V124H264V52Z" fill="#EFF6FF" stroke="#60A5FA" strokeWidth="1.4" strokeLinejoin="round" />
                {/* Right Wing Windows */ }
                <rect x="282" y="72" width="14" height="18" rx="2.5" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.3" />
                <line x1="289" y1="72" x2="289" y2="90" stroke="#3B82F6" strokeWidth="1" strokeOpacity="0.6" />
                <rect x="282" y="98" width="14" height="18" rx="2.5" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />
                <rect x="238" y="72" width="16" height="20" rx="2.5" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.3" />
                <line x1="246" y1="72" x2="246" y2="92" stroke="#2563EB" strokeWidth="1" strokeOpacity="0.7" />
                <line x1="238" y1="82" x2="254" y2="82" stroke="#2563EB" strokeWidth="1" strokeOpacity="0.7" />
                <rect x="238" y="100" width="16" height="18" rx="2.5" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="1.2" />

                {/* Center Main Hall Body */ }
                <rect x="116" y="46" width="108" height="78" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="1.5" />

                {/* Main Pediment / Triangular Roof */ }
                <polygon points="170,12 110,46 230,46" fill="url(#roofGrad)" stroke="#2563EB" strokeWidth="1.8" strokeLinejoin="round" />
                {/* Inner Pediment Arch & Cornice */ }
                <polygon points="170,19 122,43 218,43" fill="none" stroke="#60A5FA" strokeWidth="1" strokeOpacity="0.7" />
                <line x1="106" y1="46" x2="234" y2="46" stroke="#1D4ED8" strokeWidth="2" strokeLinecap="round" />

                {/* Campus Clock / Star Emblem in Gable */ }
                <circle cx="170" cy="33" r="6.5" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.4" />
                <circle cx="170" cy="33" r="2" fill="#2563EB" />
                <line x1="170" y1="29" x2="170" y2="33" stroke="#2563EB" strokeWidth="1" />
                <line x1="170" y1="33" x2="173" y2="33" stroke="#2563EB" strokeWidth="1" />

                {/* Architectural Columns / Pillars */ }
                <g stroke="#3B82F6" strokeWidth="1.3">
                  {/* Column 1 */ }
                  <rect x="124" y="49" width="8" height="62" rx="1.5" fill="#EFF6FF" />
                  <line x1="122" y1="49" x2="134" y2="49" stroke="#2563EB" strokeWidth="1.5" />
                  <line x1="122" y1="111" x2="134" y2="111" stroke="#2563EB" strokeWidth="1.5" />

                  {/* Column 2 */ }
                  <rect x="144" y="49" width="8" height="62" rx="1.5" fill="#EFF6FF" />
                  <line x1="142" y1="49" x2="154" y2="49" stroke="#2563EB" strokeWidth="1.5" />
                  <line x1="142" y1="111" x2="154" y2="111" stroke="#2563EB" strokeWidth="1.5" />

                  {/* Column 3 */ }
                  <rect x="188" y="49" width="8" height="62" rx="1.5" fill="#EFF6FF" />
                  <line x1="186" y1="49" x2="198" y2="49" stroke="#2563EB" strokeWidth="1.5" />
                  <line x1="186" y1="111" x2="198" y2="111" stroke="#2563EB" strokeWidth="1.5" />

                  {/* Column 4 */ }
                  <rect x="208" y="49" width="8" height="62" rx="1.5" fill="#EFF6FF" />
                  <line x1="206" y1="49" x2="218" y2="49" stroke="#2563EB" strokeWidth="1.5" />
                  <line x1="206" y1="111" x2="218" y2="111" stroke="#2563EB" strokeWidth="1.5" />
                </g>

                {/* Central Grand Arched Portal */ }
                <path d="M160 118V68C160 62.4772 164.477 58 170 58C175.523 58 180 62.4772 180 68V118H160Z" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.5" />
                {/* Arched Fanlight & Door Details */ }
                <path d="M163 68C163 64.134 166.134 61 170 61C173.866 61 177 64.134 177 68H163Z" fill="#BFDBFE" stroke="#1D4ED8" strokeWidth="1" />
                <line x1="170" y1="68" x2="170" y2="118" stroke="#2563EB" strokeWidth="1.2" />
                <line x1="160" y1="84" x2="180" y2="84" stroke="#3B82F6" strokeWidth="1" strokeOpacity="0.6" />

                {/* Second Story Accent Windows (Between Pillars) */ }
                <rect x="134" y="58" width="8" height="15" rx="4" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1" />
                <rect x="198" y="58" width="8" height="15" rx="4" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1" />

                {/* Ground Steps & Baseline Base */ }
                <rect x="104" y="118" width="132" height="4" rx="1" fill="#EFF6FF" stroke="#60A5FA" strokeWidth="1.2" />
                <rect x="92" y="122" width="156" height="3" rx="1" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.2" />
                <line x1="16" y1="124" x2="324" y2="124" stroke="#93C5FD" strokeWidth="1.5" strokeLinecap="round" />

                {/* Campus Botanical Accents flanking the building */ }
                <path d="M20 124C20 116 26 112 32 112C32 119 28 124 20 124Z" fill="#BFDBFE" stroke="#3B82F6" strokeWidth="1" />
                <path d="M320 124C320 116 314 112 308 112C308 119 312 124 320 124Z" fill="#BFDBFE" stroke="#3B82F6" strokeWidth="1" />
              </svg>
            </div>

            {/* Login Card - Clean and minimal */ }
            <div className="bg-surface rounded-2xl p-space-lg shadow-sm border border-border transition-all duration-300 relative">
              {/* Error alert - hidden by default, shown when reason matches */ }
              {reason === "session_expired" ? (
                <div className="mb-space-md p-space-md bg-danger-bg rounded-xl border border-danger-border flex items-start gap-space-sm transition-all" style={{ display: 'flex' }}>
                  <svg className="w-5 h-5 text-danger shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" x2="12" y1="8" y2="12" />
                    <line x1="12" x2="12.01" y1="16" y2="16" />
                  </svg>
                  <div>
                    <p className="font-small text-small text-danger font-semibold">
                      Sesi berakhir. Silakan masuk lagi.
                    </p>
                    <p className="font-micro text-micro text-danger/80 mt-0.5">
                      Silakan masuk kembali untuk melanjutkan.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="hidden mb-space-md p-space-md bg-danger-bg rounded-xl border border-danger-border flex items-start gap-space-sm transition-all" id="errorAlert">
                  <svg className="w-5 h-5 text-danger shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" x2="12" y1="8" y2="12" />
                    <line x1="12" x2="12.01" y1="16" y2="16" />
                  </svg>
                  <div>
                    <p className="font-small text-small text-danger font-semibold">
                      Email atau kata sandi tidak cocok
                    </p>
                    <p className="font-micro text-micro text-danger/80 mt-0.5">
                      Silakan periksa kembali email kampus dan kata sandi Anda.
                    </p>
                  </div>
                </div>
              )}

              <LoginForm next={next} variant="mobile" />

              {/* Footer - Register link */ }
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