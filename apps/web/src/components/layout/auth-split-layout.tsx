import { ArrowLeft, BadgeCheck, UserRound, HelpCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export interface AuthSplitLayoutProps {
  /** `admin` menampilkan penanda host admin (P-18). */
  variant?: "public" | "admin";
  /** Variant panel kiri: `simple` untuk P-03, P-04, P-05; `building` untuk P-06, P-07; `admin` untuk P-18. */
  leftPanel?: "simple" | "building" | "admin";
  /** Tampilkan tombol back di mobile header (P-06, P-07). */
  showBackButton?: boolean;
  /** Tampilkan link Bantuan di mobile header (P-06, P-07). */
  showHelpLink?: boolean;
  /** Judul halaman untuk mobile (digunakan di dalam card). */
  mobileTitle?: string;
  /** Subtitle halaman untuk mobile (digunakan di dalam card). */
  mobileSubtitle?: string;
  /** Illustration variant untuk mobile building: "keyvault" (P-06) | "observatory" (P-07). */
  mobileIllustration?: "keyvault" | "observatory";
  /** Sembunyikan mobile header sepenuhnya (P-05 verifikasi-email merender header sendiri). */
  hideMobileHeader?: boolean;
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
  showHelpLink = false,
  mobileTitle,
  mobileSubtitle,
  mobileIllustration,
  hideMobileHeader = false,
  children,
}: AuthSplitLayoutProps) {
  // Admin variant otomatis menggunakan leftPanel admin
  const effectiveLeftPanel = variant === "admin" ? "admin" : leftPanel;

  // Render panel kiri berdasarkan variant - dipisah dari JSX utama untuk menghindari ternary kompleks
  function renderLeftPanel() {
    switch (effectiveLeftPanel) {
      case "simple": {
        return (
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
              <div className="relative z-10 my-auto max-w-lg">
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
        );
      }
      case "building": {
        return (
          <>
            {/* LEFT PANEL VARIANT: Building (P-04 Login style - dark gradient) */}
            {/* Background: dark blue gradient matching P-04 login */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#2F6DF2] via-[#2563EB] to-[#1D62E8]" aria-hidden="true" />

            {/* Decorative circles - matching P-04 login */}
            <span className="absolute top-[-300px] right-[-120px] size-[520px] rounded-full border border-white/12 pointer-events-none" aria-hidden="true" />
            <span className="absolute bottom-[-480px] left-[-200px] size-[760px] rounded-full border border-white/12 pointer-events-none" aria-hidden="true" />

            {/* Decorative floating cards for visual interest (P-06 forgot password) */}
            <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
              <div className="absolute top-1/4 left-1/4 w-48 h-32 rounded-xl border border-white/10 bg-white/5" />
              <div className="absolute top-1/3 right-1/5 w-40 h-28 rounded-xl border border-white/10 bg-white/5 rotate-3" />
              <div className="absolute bottom-1/3 left-1/6 w-52 h-24 rounded-xl border border-white/10 bg-white/5 -rotate-2" />
              <div className="absolute bottom-1/4 right-1/4 w-36 h-36 rounded-xl border border-white/10 bg-white/5" />
            </div>

            {/* Content */}
            <div className="relative z-10 flex flex-col justify-between p-[56px] lg:p-[56px_64px_0] flex-col text-white h-full">
              {/* Top: Logo Ruang Tumbuh - matching P-04 login */}
              <div className="relative z-10 flex items-center gap-3 font-bold text-[22px] tracking-[-0.02em]">
                <span className="size-10 rounded-[10px] bg-white text-[#2563EB] grid place-items-center">
                  <svg className="size-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M10 18v-7" />
                    <path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z" />
                    <path d="M14 18v-7" />
                    <path d="M18 18v-7" />
                    <path d="M3 22h18" />
                    <path d="M6 18v-7" />
                  </svg>
                </span>
                RuangTumbuh
              </div>

              {/* Center: Hero Headline Display - matching P-04 login */}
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

              {/* Decorative pills - matching P-04 login */}
              <span className="absolute bottom-[260px] left-[110px] w-16 h-[14px] rounded-full bg-white/22 pointer-events-none" aria-hidden="true" />
              <span className="absolute bottom-[280px] right-[150px] w-14 h-[14px] rounded-full bg-white/22 pointer-events-none" aria-hidden="true" />

              {/* Building Illustration SVG - matching P-04 login */}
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
            </div>
          </>
        );
      }
      case "admin": {
        return (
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
        );
      }
      default:
        return null;
    }
  }

  // Render mobile campus illustration for building variant
  function renderMobileIllustration(variant?: "keyvault" | "observatory") {
    if (!variant) return null;

    if (variant === "keyvault") {
      // P-06 Lupa Kata Sandi - Campus Key Vault / Observatory Tower
      return (
        <svg className="w-full max-w-[340px] h-36" fill="none" viewBox="0 0 340 130" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="skyGlowReset" x1="170" y1="0" x2="170" y2="130" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="roofGradReset" x1="170" y1="10" x2="170" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.20" />
              <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.45" />
            </linearGradient>
          </defs>
          <circle cx="170" cy="44" fill="url(#skyGlowReset)" r="48" />
          {/* Left Wing */}
          <path d="M32 66L78 56V124H32V66Z" fill="#F8FAFC" stroke="#93C5FD" strokeLinejoin="round" strokeWidth="1.4" />
          <path d="M78 56L118 60V124H78V56Z" fill="#EFF6FF" stroke="#60A5FA" strokeLinejoin="round" strokeWidth="1.4" />
          <rect fill="#DBEAFE" height="18" rx="2.5" stroke="#3B82F6" strokeWidth="1.3" width="14" x="48" y="76" />
          <line stroke="#3B82F6" strokeOpacity="0.6" strokeWidth="1" x1="55" x2="55" y1="76" y2="94" />
          <rect fill="#FFFFFF" height="16" rx="2.5" stroke="#93C5FD" strokeWidth="1.2" width="14" x="48" y="100" />
          <rect fill="#DBEAFE" height="20" rx="2.5" stroke="#2563EB" strokeWidth="1.3" width="16" x="88" y="74" />
          <line stroke="#2563EB" strokeOpacity="0.7" strokeWidth="1" x1="96" x2="96" y1="74" y2="94" />
          <rect fill="#FFFFFF" height="16" rx="2.5" stroke="#60A5FA" strokeWidth="1.2" width="16" x="88" y="100" />
          {/* Right Wing */}
          <path d="M308 66L262 56V124H308V66Z" fill="#F8FAFC" stroke="#93C5FD" strokeLinejoin="round" strokeWidth="1.4" />
          <path d="M262 56L222 60V124H262V56Z" fill="#EFF6FF" stroke="#60A5FA" strokeLinejoin="round" strokeWidth="1.4" />
          <rect fill="#DBEAFE" height="18" rx="2.5" stroke="#3B82F6" strokeWidth="1.3" width="14" x="278" y="76" />
          <line stroke="#3B82F6" strokeOpacity="0.6" strokeWidth="1" x1="285" x2="285" y1="76" y2="94" />
          <rect fill="#FFFFFF" height="16" rx="2.5" stroke="#93C5FD" strokeWidth="1.2" width="14" x="278" y="100" />
          <rect fill="#DBEAFE" height="20" rx="2.5" stroke="#2563EB" strokeWidth="1.3" width="16" x="236" y="74" />
          <line stroke="#2563EB" strokeOpacity="0.7" strokeWidth="1" x1="244" x2="244" y1="74" y2="94" />
          <rect fill="#FFFFFF" height="16" rx="2.5" stroke="#60A5FA" strokeWidth="1.2" width="16" x="236" y="100" />
          {/* Main Building Core */}
          <rect fill="#FFFFFF" height="76" stroke="#3B82F6" strokeWidth="1.5" width="104" x="118" y="48" />
          <polygon fill="url(#roofGradReset)" points="170,14 112,48 228,48" stroke="#2563EB" strokeLinejoin="round" strokeWidth="1.8" />
          <polygon fill="none" points="170,21 124,45 216,45" stroke="#60A5FA" strokeOpacity="0.7" strokeWidth="1" />
          <line stroke="#1D4ED8" strokeLinecap="round" strokeWidth="2" x1="108" x2="232" y1="48" y2="48" />
          {/* Campus Key Vault / Shield Emblem in Gable */}
          <circle cx="170" cy="33" fill="#EFF6FF" r="8" stroke="#2563EB" strokeWidth="1.4" />
          <rect fill="#2563EB" height="5" rx="1" width="6" x="167" y="32" />
          <path d="M168 32V30.5C168 29.4 168.9 28.5 170 28.5C171.1 28.5 172 29.4 172 30.5V32" fill="none" stroke="#2563EB" strokeWidth="1.2" />
          {/* Columns */}
          <g stroke="#3B82F6" strokeWidth="1.3">
            <rect fill="#EFF6FF" height="60" rx="1.5" width="8" x="126" y="51" />
            <line stroke="#2563EB" strokeWidth="1.5" x1="124" x2="136" y1="51" y2="51" />
            <line stroke="#2563EB" strokeWidth="1.5" x1="124" x2="136" y1="111" y2="111" />
            <rect fill="#EFF6FF" height="60" rx="1.5" width="8" x="145" y="51" />
            <line stroke="#2563EB" strokeWidth="1.5" x1="143" x2="155" y1="51" y2="51" />
            <line stroke="#2563EB" strokeWidth="1.5" x1="143" x2="155" y1="111" y2="111" />
            <rect fill="#EFF6FF" height="60" rx="1.5" width="8" x="187" y="51" />
            <line stroke="#2563EB" strokeWidth="1.5" x1="185" x2="197" y1="51" y2="51" />
            <line stroke="#2563EB" strokeWidth="1.5" x1="185" x2="197" y1="111" y2="111" />
            <rect fill="#EFF6FF" height="60" rx="1.5" width="8" x="206" y="51" />
            <line stroke="#2563EB" strokeWidth="1.5" x1="204" x2="216" y1="51" y2="51" />
            <line stroke="#2563EB" strokeWidth="1.5" x1="204" x2="216" y1="111" y2="111" />
          </g>
          {/* Vault Portal / Keyhole Arch */}
          <path d="M160 118V68C160 62.5 164.5 58 170 58C175.5 58 180 62.5 180 68V118H160Z" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.5" />
          <circle cx="170" cy="80" fill="#1D4ED8" r="3.5" />
          <line stroke="#1D4ED8" strokeWidth="1.5" x1="170" x2="170" y1="83" y2="90" />
          <rect fill="#DBEAFE" height="14" rx="3" stroke="#3B82F6" strokeWidth="1" width="6" x="136" y="60" />
          <rect fill="#DBEAFE" height="14" rx="3" stroke="#3B82F6" strokeWidth="1" width="6" x="198" y="60" />
          {/* Base Steps & Podium */}
          <rect fill="#EFF6FF" height="4" rx="1" stroke="#60A5FA" strokeWidth="1.2" width="128" x="106" y="118" />
          <rect fill="#DBEAFE" height="3" rx="1" stroke="#3B82F6" strokeWidth="1.2" width="152" x="94" y="122" />
          <line stroke="#93C5FD" strokeLinecap="round" strokeWidth="1.5" x1="20" x2="320" y1="124" y2="124" />
          <path d="M24 124C24 116 30 112 36 112C36 119 32 124 24 124Z" fill="#BFDBFE" stroke="#3B82F6" strokeWidth="1" />
          <path d="M316 124C316 116 310 112 304 112C304 119 308 124 316 124Z" fill="#BFDBFE" stroke="#3B82F6" strokeWidth="1" />
        </svg>
      );
    }

    if (variant === "observatory") {
      // P-07 Reset Kata Sandi - Campus Observatory (similar to login but with observatory dome)
      return (
        <svg className="w-full max-w-[340px] h-36" fill="none" viewBox="0 0 340 130" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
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
          {/* Subtle ambient glow circle behind main dome/pediment */}
          <circle cx="170" cy="44" r="48" fill="url(#skyGlow)" />
          {/* Left Wing */}
          <path d="M28 62L76 52V124H28V62Z" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M76 52L116 58V124H76V52Z" fill="#EFF6FF" stroke="#60A5FA" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Left Wing Windows */}
          <rect x="44" y="72" width="14" height="18" rx="2.5" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.3" />
          <line x1="51" y1="72" x2="51" y2="90" stroke="#3B82F6" strokeWidth="1" strokeOpacity="0.6" />
          <rect x="44" y="98" width="14" height="18" rx="2.5" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />
          <rect x="86" y="72" width="16" height="20" rx="2.5" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.3" />
          <line x1="94" y1="72" x2="94" y2="92" stroke="#2563EB" strokeWidth="1" strokeOpacity="0.7" />
          <line x1="86" y1="82" x2="102" y2="82" stroke="#2563EB" strokeWidth="1" strokeOpacity="0.7" />
          <rect x="86" y="100" width="16" height="18" rx="2.5" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="1.2" />
          {/* Right Wing */}
          <path d="M312 62L264 52V124H312V62Z" fill="#F8FAFC" stroke="#93C5FD" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M264 52L224 58V124H264V52Z" fill="#EFF6FF" stroke="#60A5FA" strokeWidth="1.4" strokeLinejoin="round" />
          {/* Right Wing Windows */}
          <rect x="282" y="72" width="14" height="18" rx="2.5" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.3" />
          <line x1="289" y1="72" x2="289" y2="90" stroke="#3B82F6" strokeWidth="1" strokeOpacity="0.6" />
          <rect x="282" y="98" width="14" height="18" rx="2.5" fill="#FFFFFF" stroke="#93C5FD" strokeWidth="1.2" />
          <rect x="238" y="72" width="16" height="20" rx="2.5" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.3" />
          <line x1="246" y1="72" x2="246" y2="92" stroke="#2563EB" strokeWidth="1" strokeOpacity="0.7" />
          <line x1="238" y1="82" x2="254" y2="82" stroke="#2563EB" strokeWidth="1" strokeOpacity="0.7" />
          <rect x="238" y="100" width="16" height="18" rx="2.5" fill="#FFFFFF" stroke="#60A5FA" strokeWidth="1.2" />
          {/* Center Main Hall Body */}
          <rect x="116" y="46" width="108" height="78" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="1.5" />
          {/* Main Pediment / Triangular Roof */}
          <polygon points="170,12 110,46 230,46" fill="url(#roofGrad)" stroke="#2563EB" strokeWidth="1.8" strokeLinejoin="round" />
          {/* Inner Pediment Arch & Cornice */}
          <polygon points="170,19 122,43 218,43" fill="none" stroke="#60A5FA" strokeWidth="1" strokeOpacity="0.7" />
          <line x1="106" y1="46" x2="234" y2="46" stroke="#1D4ED8" strokeWidth="2" strokeLinecap="round" />
          {/* Campus Observatory Dome Emblem in Gable */}
          <circle cx="170" cy="33" r="6.5" fill="#EFF6FF" stroke="#2563EB" strokeWidth="1.4" />
          <circle cx="170" cy="33" r="2" fill="#2563EB" />
          <line x1="170" y1="29" x2="170" y2="33" stroke="#2563EB" strokeWidth="1" />
          <line x1="170" y1="33" x2="173" y2="33" stroke="#2563EB" strokeWidth="1" />
          {/* Architectural Columns / Pillars */}
          <g stroke="#3B82F6" strokeWidth="1.3">
            {/* Column 1 */}
            <rect x="124" y="49" width="8" height="62" rx="1.5" fill="#EFF6FF" />
            <line x1="122" y1="49" x2="134" y2="49" stroke="#2563EB" strokeWidth="1.5" />
            <line x1="122" y1="111" x2="134" y2="111" stroke="#2563EB" strokeWidth="1.5" />
            {/* Column 2 */}
            <rect x="144" y="49" width="8" height="62" rx="1.5" fill="#EFF6FF" />
            <line x1="142" y1="49" x2="154" y2="49" stroke="#2563EB" strokeWidth="1.5" />
            <line x1="142" y1="111" x2="154" y2="111" stroke="#2563EB" strokeWidth="1.5" />
            {/* Column 3 */}
            <rect x="188" y="49" width="8" height="62" rx="1.5" fill="#EFF6FF" />
            <line x1="186" y1="49" x2="198" y2="49" stroke="#2563EB" strokeWidth="1.5" />
            <line x1="186" y1="111" x2="198" y2="111" stroke="#2563EB" strokeWidth="1.5" />
            {/* Column 4 */}
            <rect x="208" y="49" width="8" height="62" rx="1.5" fill="#EFF6FF" />
            <line x1="206" y1="49" x2="218" y2="49" stroke="#2563EB" strokeWidth="1.5" />
            <line x1="206" y1="111" x2="218" y2="111" stroke="#2563EB" strokeWidth="1.5" />
          </g>
          {/* Central Grand Arched Portal */}
          <path d="M160 118V68C160 62.4772 164.477 58 170 58C175.523 58 180 62.4772 180 68V118H160Z" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.5" />
          {/* Arched Fanlight & Door Details */}
          <path d="M163 68C163 64.134 166.134 61 170 61C173.866 61 177 64.134 177 68H163Z" fill="#BFDBFE" stroke="#1D4ED8" strokeWidth="1" />
          <line x1="170" y1="68" x2="170" y2="118" stroke="#2563EB" strokeWidth="1.2" />
          <line x1="160" y1="84" x2="180" y2="84" stroke="#3B82F6" strokeWidth="1" strokeOpacity="0.6" />
          {/* Second Story Accent Windows (Between Pillars) */}
          <rect x="134" y="58" width="8" height="15" rx="4" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1" />
          <rect x="198" y="58" width="8" height="15" rx="4" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1" />
          {/* Ground Steps & Baseline Base */}
          <rect x="104" y="118" width="132" height="4" rx="1" fill="#EFF6FF" stroke="#60A5FA" strokeWidth="1.2" />
          <rect x="92" y="122" width="156" height="3" rx="1" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1.2" />
          <line x1="16" y1="124" x2="324" y2="124" stroke="#93C5FD" strokeWidth="1.5" strokeLinecap="round" />
          {/* Campus Botanical Accents flanking the building */}
          <path d="M20 124C20 116 26 112 32 112C32 119 28 124 20 124Z" fill="#BFDBFE" stroke="#3B82F6" strokeWidth="1" />
          <path d="M320 124C320 116 314 112 308 112C308 119 312 124 320 124Z" fill="#BFDBFE" stroke="#3B82F6" strokeWidth="1" />
        </svg>
      );
    }

    return null;
  }

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-canvas">
      {/* ===== MOBILE: Fixed Header (matches design-stitch) ===== */}
      {!hideMobileHeader && (
        <header className="fixed top-0 left-0 right-0 z-50 bg-canvas/80 backdrop-blur-xl border-b border-border lg:hidden">
          <div className="h-16 px-gutter flex items-center justify-between">
            <div className="flex items-center gap-space-sm">
              {showBackButton && (
                <button
                  aria-label="Kembali"
                  className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-lg text-text hover:bg-surface-container transition-all"
                  onClick={() => history.back()}
                  type="button"
                >
                  <ArrowLeft aria-hidden="true" className="size-5 text-text" />
                </button>
              )}
              <div className="flex items-center gap-space-sm">
                <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shadow-sm">
                  <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
                </div>
                <span className="font-h4 text-h4 font-bold text-text tracking-tight">Ruang Tumbuh</span>
              </div>
            </div>
            {showHelpLink && (
              <Link
                href="/bantuan"
                className="flex items-center gap-1 px-space-sm py-1 rounded-full bg-surface border border-border text-text-muted hover:text-text hover:bg-surface-container transition-all text-small font-medium"
              >
                <HelpCircle className="w-3.5 h-3.5 text-text-subtle" aria-hidden="true" strokeWidth={2} />
                <span>Bantuan</span>
              </Link>
            )}
            {!showHelpLink && (
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                <UserRound aria-hidden="true" className="size-[18px] text-on-primary" />
              </div>
            )}
          </div>
        </header>
      )}

      {/* ===== DESKTOP: Split Layout (≥ 900px breakpoint) ===== */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-[100dvh] pt-16 lg:pt-0">
        {/* LEFT PANEL - Hidden on mobile < 900px */}
        <aside className="hidden lg:flex lg:w-1/2 lg:min-h-[100dvh] shrink-0 relative overflow-hidden flex-col">
          {renderLeftPanel()}
        </aside>

        {/* RIGHT PANEL - Form Side */}
        <section
          id="main"
          className="flex flex-1 flex-col items-center justify-start overflow-y-auto bg-canvas p-[var(--space-6)] md:p-[var(--space-8)] lg:justify-center lg:p-[48px_56px] lg:min-h-[100dvh]"
        >
          {/* Mobile Brand Header (shown on mobile for simple/admin variants, hidden on desktop) */}
          {/* Hidden for building variant (P-06, P-07) since title is inside card */}
          {/* Hidden when hideMobileHeader is true (P-05 verifikasi-email has custom header) */}
          {(!hideMobileHeader && leftPanel !== "building") && (
            <div className="mb-[var(--space-8)] flex w-full max-w-[420px] items-center gap-[var(--space-3)] lg:hidden">
              {showBackButton && (
                <button
                  aria-label="Kembali"
                  className="w-11 h-11 -ml-space-xs flex items-center justify-center text-text hover:text-primary transition-colors"
                  onClick={() => history.back()}
                  type="button"
                >
                  <ArrowLeft aria-hidden="true" className="size-[22px]" />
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
          )}

          {/* Content rendering based on leftPanel variant */}
          {leftPanel === "building" ? (
            <>
              {/* Mobile (< lg): Building variant - illustration + card wrapper */}
              <div className="lg:hidden w-full max-w-[375px] mx-auto px-gutter">
                {/* Campus Illustration */}
                <div className="relative w-full flex items-center justify-center -mb-8 pointer-events-none select-none z-0 opacity-80">
                  {renderMobileIllustration(mobileIllustration)}
                </div>
                {/* White Card Wrapper */}
                <div className="bg-surface rounded-2xl p-space-lg shadow-sm border border-border transition-all duration-300 relative z-10">
                  {mobileTitle && (
                    <div className="pt-3 pb-space-md flex flex-col gap-1">
                      <h1 className="font-h2 text-h2 font-bold text-text tracking-tight mt-1">
                        {mobileTitle}
                      </h1>
                      {mobileSubtitle && (
                        <p className="font-small text-small text-text-muted leading-relaxed">
                          {mobileSubtitle}
                        </p>
                      )}
                    </div>
                  )}
                  {children}
                </div>
              </div>
              {/* Desktop (lg:): Building variant - form in card wrapper like mobile */}
              <div className="hidden lg:block w-full max-w-[420px]">
                <div className="bg-surface rounded-2xl p-space-lg shadow-sm border border-border transition-all duration-300">
                  {children}
                </div>
              </div>
            </>
          ) : (
            <div className="w-full max-w-[420px]">
              {variant === "admin" ? (
                <p className="mb-[var(--space-3)] inline-flex items-center gap-[var(--space-2)] rounded-[var(--radius-full)] border border-border bg-surface px-[var(--space-3)] py-[var(--space-1)] text-label font-semibold text-text-muted">
                  <BadgeCheck aria-hidden="true" className="size-4 text-primary-ink" />
                  Host admin
                </p>
              ) : null}
              {/* Desktop: Simple variant - form in card wrapper like building variant */}
              <div className="hidden lg:block">
                <div className="bg-surface rounded-2xl p-space-lg shadow-sm border border-border transition-all duration-300">
                  {children}
                </div>
              </div>
              {/* Mobile: Simple variant - form in card wrapper (handled by mobile header section) */}
              <div className="lg:hidden">
                <div className="bg-surface rounded-2xl p-space-lg shadow-sm border border-border transition-all duration-300">
                  {children}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}