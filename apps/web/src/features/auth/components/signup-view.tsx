"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { AuthLeftPanel } from "./auth-left-panel";
import { OrganizerSignupForm } from "./organizer-signup-form";
import { StudentSignupForm } from "./student-signup-form";
import { StudentSignupFormMobile } from "./student-signup-form-mobile";

export type SignupRole = "student" | "organizer";

/**
 * Hook to detect mobile screen (< 900px matching design-stitch breakpoint)
 */
function useIsMobile(breakpoint = 900) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < breakpoint);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, [breakpoint]);

  return isMobile;
}

/**
 * Campus Architecture Background Illustration SVG
 * Matches design-stitch: docs/design-stitch/mahasiswa/P-03_daftar-akun/mobile-375/index.html
 */
function CampusIllustration() {
  return (
    <div className="relative w-full flex items-center justify-center -mb-8 pointer-events-none select-none z-0 opacity-80">
      <svg className="w-full max-w-[340px] h-36" fill="none" viewBox="0 0 340 130" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient gradientUnits="userSpaceOnUse" id="skyGlowDaftar" x1="170" x2="170" y1="0" y2="130">
            <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient gradientUnits="userSpaceOnUse" id="roofGradDaftar" x1="170" x2="170" y1="10" y2="50">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <circle cx="170" cy="44" fill="url(#skyGlowDaftar)" r="48" />
        <path d="M28 62L76 52V124H28V62Z" fill="#F8FAFC" stroke="#93C5FD" strokeLinejoin="round" strokeWidth="1.4" />
        <path d="M76 52L116 58V124H76V52Z" fill="#EFF6FF" stroke="#60A5FA" strokeLinejoin="round" strokeWidth="1.4" />
        <rect fill="#DBEAFE" height="18" rx="2.5" stroke="#3B82F6" strokeWidth="1.3" width="14" x="44" y="72" />
        <line stroke="#3B82F6" strokeOpacity="0.6" strokeWidth="1" x1="51" x2="51" y1="72" y2="90" />
        <rect fill="#FFFFFF" height="18" rx="2.5" stroke="#93C5FD" strokeWidth="1.2" width="14" x="44" y="98" />
        <rect fill="#DBEAFE" height="20" rx="2.5" stroke="#2563EB" strokeWidth="1.3" width="16" x="86" y="72" />
        <line stroke="#2563EB" strokeOpacity="0.7" strokeWidth="1" x1="94" x2="94" y1="72" y2="92" />
        <line stroke="#2563EB" strokeOpacity="0.7" strokeWidth="1" x1="86" x2="102" y1="82" y2="82" />
        <rect fill="#FFFFFF" height="18" rx="2.5" stroke="#60A5FA" strokeWidth="1.2" width="16" x="86" y="100" />
        <path d="M312 62L264 52V124H312V62Z" fill="#F8FAFC" stroke="#93C5FD" strokeLinejoin="round" strokeWidth="1.4" />
        <path d="M264 52L224 58V124H264V52Z" fill="#EFF6FF" stroke="#60A5FA" strokeLinejoin="round" strokeWidth="1.4" />
        <rect fill="#DBEAFE" height="18" rx="2.5" stroke="#3B82F6" strokeWidth="1.3" width="14" x="282" y="72" />
        <line stroke="#3B82F6" strokeOpacity="0.6" strokeWidth="1" x1="289" x2="289" y1="72" y2="90" />
        <rect fill="#FFFFFF" height="18" rx="2.5" stroke="#93C5FD" strokeWidth="1.2" width="14" x="282" y="98" />
        <rect fill="#DBEAFE" height="20" rx="2.5" stroke="#2563EB" strokeWidth="1.3" width="16" x="238" y="72" />
        <line stroke="#2563EB" strokeOpacity="0.7" strokeWidth="1" x1="246" x2="246" y1="72" y2="92" />
        <line stroke="#2563EB" strokeOpacity="0.7" strokeWidth="1" x1="238" x2="254" y1="82" y2="82" />
        <rect fill="#FFFFFF" height="18" rx="2.5" stroke="#60A5FA" strokeWidth="1.2" width="16" x="238" y="100" />
        <rect fill="#FFFFFF" height="78" stroke="#3B82F6" strokeWidth="1.5" width="108" x="116" y="46" />
        <polygon fill="url(#roofGradDaftar)" points="170,12 110,46 230,46" stroke="#2563EB" strokeLinejoin="round" strokeWidth="1.8" />
        <polygon fill="none" points="170,19 122,43 218,43" stroke="#60A5FA" strokeOpacity="0.7" strokeWidth="1" />
        <line stroke="#1D4ED8" strokeLinecap="round" strokeWidth="2" x1="106" x2="234" y1="46" y2="46" />
        <circle cx="170" cy="33" fill="#EFF6FF" r="6.5" stroke="#2563EB" strokeWidth="1.4" />
        <circle cx="170" cy="33" fill="#2563EB" r="2" />
        <line stroke="#2563EB" strokeWidth="1" x1="170" x2="170" y1="29" y2="33" />
        <line stroke="#2563EB" strokeWidth="1" x1="170" x2="173" y1="33" y2="33" />
        <g stroke="#3B82F6" strokeWidth="1.3">
          <rect fill="#EFF6FF" height="62" rx="1.5" width="8" x="124" y="49" />
          <line stroke="#2563EB" strokeWidth="1.5" x1="122" x2="134" y1="49" y2="49" />
          <line stroke="#2563EB" strokeWidth="1.5" x1="122" x2="134" y1="111" y2="111" />
          <rect fill="#EFF6FF" height="62" rx="1.5" width="8" x="144" y="49" />
          <line stroke="#2563EB" strokeWidth="1.5" x1="142" x2="154" y1="49" y2="49" />
          <line stroke="#2563EB" strokeWidth="1.5" x1="142" x2="154" y1="111" y2="111" />
          <rect fill="#EFF6FF" height="62" rx="1.5" width="8" x="188" y="49" />
          <line stroke="#2563EB" strokeWidth="1.5" x1="186" x2="198" y1="49" y2="49" />
          <line stroke="#2563EB" strokeWidth="1.5" x1="186" x2="198" y1="111" y2="111" />
          <rect fill="#EFF6FF" height="62" rx="1.5" width="8" x="208" y="49" />
          <line stroke="#2563EB" strokeWidth="1.5" x1="206" x2="218" y1="49" y2="49" />
          <line stroke="#2563EB" strokeWidth="1.5" x1="206" x2="218" y1="111" y2="111" />
        </g>
        <path d="M160 118V68C160 62.4772 164.477 58 170 58C175.523 58 180 62.4772 180 68V118H160Z" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.5" />
        <path d="M163 68C163 64.134 166.134 61 170 61C173.866 61 177 64.134 177 68H163Z" fill="#BFDBFE" stroke="#1D4ED8" strokeWidth="1" />
        <line stroke="#2563EB" strokeWidth="1.2" x1="170" x2="170" y1="68" y2="118" />
        <line stroke="#3B82F6" strokeOpacity="0.6" strokeWidth="1" x1="160" x2="180" y1="84" y2="84" />
        <rect fill="#DBEAFE" height="15" rx="4" stroke="#3B82F6" strokeWidth="1" width="8" x="134" y="58" />
        <rect fill="#DBEAFE" height="15" rx="4" stroke="#3B82F6" strokeWidth="1" width="8" x="198" y="58" />
        <rect fill="#EFF6FF" height="4" rx="1" stroke="#60A5FA" strokeWidth="1.2" width="132" x="104" y="118" />
        <rect fill="#DBEAFE" height="3" rx="1" stroke="#3B82F6" strokeWidth="1.2" width="156" x="92" y="122" />
        <line stroke="#93C5FD" strokeLinecap="round" strokeWidth="1.5" x1="16" x2="324" y1="124" y2="124" />
        <path d="M20 124C20 116 26 112 32 112C32 119 28 124 20 124Z" fill="#BFDBFE" stroke="#3B82F6" strokeWidth="1" />
        <path d="M320 124C320 116 314 112 308 112C308 119 312 124 320 124Z" fill="#BFDBFE" stroke="#3B82F6" strokeWidth="1" />
      </svg>
    </div>
  );
}

/**
 * P-03 (design-stitch exact match): split layout dengan panel kiri gradient
 * biru + ilustrasi, panel kanan form putih dengan role selector.
 * Acuan visual: `docs/design-stitch/mahasiswa/P-03_daftar-akun/desktop/index.html`
 * dan `docs/design-stitch/penyelenggara/P-03_daftar-akun/desktop/index.html`
 * 
 * Mobile (< 900px): Fixed header + card-based form (design-stitch mobile-375)
 * Desktop (≥ 900px): Split layout with left panel + role selector + 7-field form
 */
export function SignupView() {
  const [role, setRole] = useState<SignupRole>("student");
  const isMobile = useIsMobile(900);

  // Mobile layout (matches design-stitch mobile-375 Default variant)
  if (isMobile) {
    return (
      <div className="w-full max-w-[375px] min-h-screen flex flex-col relative bg-canvas shadow-[0_0_24px_rgba(15,23,42,0.03)] mx-auto">
        {/* Fixed Header */}
        <header className="fixed top-0 w-full max-w-[375px] z-50 bg-canvas/80 backdrop-blur-xl pt-safe">
          <div className="h-14 px-gutter flex items-center justify-between border-b border-border bg-canvas/90 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <button
                aria-label="Kembali"
                className="w-9 h-9 -ml-1.5 flex items-center justify-center rounded-lg text-text hover:bg-surface-container transition-all"
                onClick={() => history.back()}
                type="button"
              >
                <svg className="w-5 h-5 text-text" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
                  <path d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
              </button>
              <div className="flex items-center gap-space-sm">
                <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shadow-sm">
                  <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
                </div>
                <span className="font-h4 text-h4 font-bold text-text tracking-tight">Ruang Tumbuh</span>
              </div>
            </div>
            <a className="flex items-center gap-1 px-space-sm py-1 rounded-full bg-surface border border-border text-text-muted hover:text-text hover:bg-surface-container transition-all text-small font-medium" href="#bantuan">
              <svg className="w-3.5 h-3.5 text-text-subtle" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" x2="12.01" y1="17" y2="17" />
              </svg>
              <span>Bantuan</span>
            </a>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex flex-col w-full px-gutter pt-16 pb-space-2xl bg-canvas">
          <div className="flex flex-col w-full">
            {/* Page Title Section */}
            <div className="pt-3 pb-space-md flex flex-col gap-1">
              <h1 className="font-h2 text-h2 font-bold text-text tracking-tight mt-1">Daftar Akun</h1>
              <p className="font-small text-small text-text-muted leading-relaxed">Buat akun mahasiswa untuk mendaftar acara dan kepanitiaan kampus.</p>
            </div>

            {/* Campus Architecture Background Illustration */}
            <CampusIllustration />

            {/* Main Form Card */}
            <div className="bg-surface rounded-2xl p-space-lg shadow-sm border border-border transition-all duration-300 relative z-10">
              <StudentSignupFormMobile />

              {/* Login Alternative Link */}
              <div className="mt-space-lg pt-space-md border-t border-border text-center">
                <p className="font-small text-small text-text-muted">Sudah punya akun?{" "}
                  <a className="font-label text-label text-primary-ink font-semibold hover:underline inline-flex items-center gap-1" href="/login">
                    <span>Masuk</span>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </a>
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Desktop layout (matches design-stitch desktop)
  return (
    <main className="relative min-h-[100dvh] flex">
      {/* LEFT PANEL - Gradient blue with illustration (hidden on mobile < 900px) */}
      <AuthLeftPanel />

      {/* RIGHT PANEL - Form */}
      <section className="flex-1 flex items-center justify-center p-[48px_56px] bg-white min-h-[100dvh]">
        <div className="w-full max-w-[528px]">
          {/* Eyebrow */}
          <div className="text-[12px] font-bold tracking-[0.08em] uppercase text-[#2563EB] mb-[8px]">
            Bergabung dengan RuangTumbuh
          </div>

          {/* Title */}
          <h2 className="text-[32px] font-extrabold tracking-[-0.03em] text-[#0F172A] leading-[1.15]">
            Buat Akun Anda
          </h2>

          {/* Subtitle */}
          <p className="text-[#64748B] text-[15px] mt-[10px] mb-[22px]">
            Lengkapi data berikut untuk mulai menjelajah.
          </p>

          {/* Role Selector */}
          <div className="grid grid-cols-2 gap-[16px] mb-[24px]" role="radiogroup" aria-label="Pilih peran pendaftaran">
            <button
              type="button"
              role="radio"
              aria-checked={role === "student"}
              onClick={() => setRole("student")}
              className={`flex items-center gap-[14px] p-[16px] border rounded-[12px] bg-white text-left text-decoration-none color-inherit transition-colors ${
                role === "student"
                  ? "border-2 border-[#2563EB] bg-[#F8FBFF]"
                  : "border-[#E2E8F0] hover:border-[#BFDBFE]"
              }`}
            >
              <span className={`size-10 rounded-[10px] flex items-center justify-center flex-shrink-0 ${
                role === "student" ? "bg-[#DBEAFE] text-[#2563EB]" : "bg-[#F1F5F9] text-[#94A3B8]"
              }`}>
                <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                </svg>
              </span>
              <span>
                <b className={`block text-[14px] font-semibold ${role === "student" ? "text-[#2563EB]" : "text-[#0F172A]"}`}>
                  Saya Mahasiswa
                </b>
                <span className="text-[12px] text-[#94A3B8]">Mencari kegiatan</span>
              </span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={role === "organizer"}
              onClick={() => setRole("organizer")}
              className={`flex items-center gap-[14px] p-[16px] border rounded-[12px] bg-white text-left text-decoration-none color-inherit transition-colors ${
                role === "organizer"
                  ? "border-2 border-[#2563EB] bg-[#F8FBFF]"
                  : "border-[#E2E8F0] hover:border-[#BFDBFE]"
              }`}
            >
              <span className={`size-10 rounded-[10px] flex items-center justify-center flex-shrink-0 ${
                role === "organizer" ? "bg-[#DBEAFE] text-[#2563EB]" : "bg-[#F1F5F9] text-[#94A3B8]"
              }`}>
                <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="5" y="3" width="14" height="18" rx="1" />
                  <path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" />
                </svg>
              </span>
              <span>
                <b className={`block text-[14px] font-semibold ${role === "organizer" ? "text-[#2563EB]" : "text-[#0F172A]"}`}>
                  Saya Penyelenggara
                </b>
                <span className="text-[12px] text-[#94A3B8]">Membuat kegiatan</span>
              </span>
            </button>
          </div>

          {/* Form Panels */}
          <div role="tabpanel" aria-labelledby="signup-tab-student" hidden={role !== "student"}>
            <StudentSignupForm />
          </div>

          <div role="tabpanel" aria-labelledby="signup-tab-organizer" hidden={role !== "organizer"}>
            <OrganizerSignupForm />
          </div>

          {/* Footer - Login link */}
          <p className="mt-[20px] text-center text-[13.5px] text-[#1E293B]">
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#2563EB] underline-offset-2 hover:underline"
            >
              Masuk di sini
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}