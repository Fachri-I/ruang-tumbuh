"use client";

import { ErrorState } from "@/components/feedback/error-state";
import { useStudentProfile } from "../hooks";
import { ChangePasswordCard } from "./change-password-card";
import { LogoutCard } from "./logout-card";
import { ProfileForm } from "./profile-form";

function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-6"
    >
      <span className="sr-only">Memuat profil…</span>
      <div className="flex flex-col gap-1 animate-pulse">
        <div className="h-7 w-40 rounded bg-canvas" />
        <div className="h-4 w-60 rounded bg-canvas" />
      </div>
      {[0, 1, 2].map((card) => (
        <div
          key={card}
          aria-hidden="true"
          className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 shadow-sm"
        >
          <div className="h-5 w-48 rounded bg-canvas" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-10 rounded-lg bg-canvas" />
            <div className="h-10 rounded-lg bg-canvas" />
            <div className="h-10 rounded-lg bg-canvas" />
            <div className="h-10 rounded-lg bg-canvas" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * P-10 (FRONTEND 3.1): profil dimuat klien lewat A-13.
 * Design-stitch exact match:
 * - Desktop: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/desktop/index.html`
 * - Mobile: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/mobile-375/index.html`
 * - Email unverified state: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/state-email-belum-terverifikasi/index.html`
 * - Logout dialog: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/dialog-keluar/index.html`
 *
 * Desktop: container max-w-[720px], pt-16, gap-6 between cards.
 * Mobile: single column with fixed header, max-w-[375px], cards p-4 gap-3.
 */
export function ProfileView() {
  const profileQuery = useStudentProfile();

  if (profileQuery.isPending) return <ProfileSkeleton />;

  if (profileQuery.isError) {
    return (
      <main id="main" className="w-full max-w-[720px] mx-auto pt-16 bg-[#F8FAFC] p-8">
        <ErrorState
          error={
            profileQuery.error instanceof Error
              ? { message: profileQuery.error.message }
              : { message: "Gagal memuat profil. Coba lagi." }
          }
          onRetry={() => void profileQuery.refetch()}
        />
      </main>
    );
  }

  const profile = profileQuery.data;

  if (!profile) {
    return (
      <main id="main" className="w-full max-w-[720px] mx-auto pt-16 bg-[#F8FAFC] p-8">
        <div className="flex flex-col gap-1 text-center py-12">
          <p className="font-h1 font-bold text-text">Profil tidak ditemukan</p>
          <p className="text-body text-text-muted">
            Data profil tidak tersedia. Silakan hubungi dukungan.
          </p>
        </div>
      </main>
    );
  }

  // Desktop layout (hidden on mobile)
  const desktopLayout = (
    <main id="main" className="w-full min-h-screen pt-16 bg-[#F8FAFC] p-8">
      <div className="w-full max-w-[720px] mx-auto flex flex-col gap-6">
        {/* Page Header */}
        <div className="flex flex-col gap-1 mb-2">
          <h1 className="text-[28px] leading-[36px] font-bold text-[#0F172A] tracking-[-0.02em]">
            Profil
          </h1>
          <p className="text-[14px] leading-[20px] text-[#475569]">
            Kelola data diri dan keamanan akun mahasiswa Anda
          </p>
        </div>

        {/* Stacked Cards */}
        <div className="flex flex-col gap-6">
          {/* Card 1: Data Diri */}
          <ProfileForm profile={profile} />

          {/* Card 2: Ubah Kata Sandi */}
          <ChangePasswordCard />

          {/* Card 3: Keluar */}
          <LogoutCard />
        </div>
      </div>
    </main>
  );

  // Mobile layout (hidden on desktop)
  const mobileLayout = (
    <main id="main" className="flex-1 flex flex-col relative w-full pt-14 pb-safe bg-canvas min-h-[100dvh]">
      {/* Fixed Header */}
      <header className="fixed top-0 inset-x-0 z-50 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] pt-safe">
        <div className="h-14 px-gutter flex items-center justify-between">
          <div className="flex items-center gap-space-sm">
            <button
              aria-label="Kembali"
              className="w-11 h-11 -ml-space-xs flex items-center justify-center text-text hover:text-primary transition-colors"
              onClick={() => window.history.back()}
              type="button"
            >
              <span className="material-symbols-outlined text-[22px]">arrow_back</span>
            </button>
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-on-primary font-h4 text-h4 font-bold select-none">
              RT
            </div>
            <div className="flex flex-col">
              <span className="font-h4 text-h4 font-bold text-text leading-tight tracking-tight">
                Ruang Tumbuh
              </span>
              <span className="font-micro text-micro text-text-subtle leading-none">
                Portal Mahasiswa
              </span>
            </div>
          </div>
          <div className="flex items-center gap-space-sm">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-col w-full px-4 pb-6 space-y-4">
        {/* Page Header */}
        <div className="pt-4 pb-1">
          <h1 className="font-h2 text-h2 text-text font-bold leading-tight">
            Profil
          </h1>
          <p className="font-body text-body text-text-muted mt-1">
            Kelola data diri dan keamanan akun mahasiswa Anda
          </p>
        </div>

        {/* Stacked Cards */}
        <div className="flex flex-col space-y-4">
          {/* Card 1: Data Diri */}
          <ProfileForm profile={profile} mobile />

          {/* Card 2: Ubah Kata Sandi */}
          <ChangePasswordCard mobile />

          {/* Card 3: Keluar */}
          <LogoutCard mobile />
        </div>
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-1px_8px_rgba(0,0,0,0.04)]">
        <div className="h-14 px-gutter flex items-center justify-around">
          <a
            href="/"
            className="flex flex-col items-center justify-center min-w-[72px] min-h-[44px] px-space-sm py-space-xs rounded-lg text-text-subtle transition-colors duration-150"
          >
            <span className="material-symbols-outlined text-[20px]">explore</span>
            <span className="font-micro text-micro mt-0.5">Katalog</span>
          </a>
          <a
            href="/student/registrations"
            className="flex flex-col items-center justify-center min-w-[72px] min-h-[44px] px-space-sm py-space-xs rounded-lg text-text-subtle transition-colors duration-150"
          >
            <span className="material-symbols-outlined text-[20px]">confirmation_number</span>
            <span className="font-micro text-micro mt-0.5">Pendaftaran</span>
          </a>
          <a
            href="/student/profile"
            aria-current="page"
            className="flex flex-col items-center justify-center min-w-[72px] min-h-[44px] px-space-sm py-space-xs rounded-lg transition-colors duration-150 bg-primary-soft text-primary-ink font-semibold"
          >
            <span className="material-symbols-outlined text-[20px]">person</span>
            <span className="font-micro text-micro mt-0.5">Profil</span>
          </a>
        </div>
      </nav>
    </main>
  );

  return (
    <>
      {/* Desktop */}
      <section className="hidden lg:block">{desktopLayout}</section>

      {/* Mobile */}
      <section className="lg:hidden">{mobileLayout}</section>
    </>
  );
}
