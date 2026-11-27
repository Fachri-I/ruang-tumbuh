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
      <div className="min-h-screen bg-canvas flex flex-col">
        {/* Fixed Header */}
        <header className="fixed top-0 left-0 right-0 z-50 bg-canvas/80 backdrop-blur-xl border-b border-border">
          <div className="h-16 px-gutter flex items-center justify-between">
            <div className="flex items-center gap-space-sm">
              <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
                <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
              </div>
              <span className="font-h4 text-h4 font-bold text-text tracking-tight">Ruang Tumbuh</span>
            </div>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex flex-col w-full px-gutter pt-16 pb-space-2xl bg-canvas">
          <div className="flex flex-col w-full">
            {/* Form Card */}
            <div className="w-full bg-surface rounded-xl p-4 shadow-sm flex flex-col">
              {/* Brand Logo Header */}
              <div className="flex items-center gap-space-sm mb-6">
                <div className="w-8 h-8 rounded-xl bg-primary-container flex items-center justify-center shadow-sm">
                  <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
                </div>
                <span className="font-h4 text-h4 font-bold text-text tracking-tight">Ruang Tumbuh</span>
              </div>

              {/* Page Title */}
              <h1 className="font-h2 text-h2 text-text mb-6">Daftar akun</h1>

              {/* Registration Form */}
              <StudentSignupFormMobile />

              {/* Bottom Navigation Link */}
              <div className="flex items-center justify-center gap-1 mt-6">
                <span className="font-body text-body text-text">Sudah punya akun?</span>
                <Link href="/login" className="font-h4 text-h4 font-semibold text-primary-ink hover:underline">
                  Masuk
                </Link>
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