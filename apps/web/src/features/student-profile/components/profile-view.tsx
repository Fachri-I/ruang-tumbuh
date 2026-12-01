"use client";

import type { CSSProperties } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { useStudentProfile } from "../hooks";
import { StudentBottomNav } from "@/features/shared/components/StudentBottomNav";
import { ChangePasswordCard } from "./change-password-card";
import { LogoutCard } from "./logout-card";
import { ProfileForm } from "./profile-form";
import { SecurityCard } from "./security-card";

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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          {[0, 1].map((card) => (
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
        <div className="flex flex-col gap-6">
          {[0, 1].map((card) => (
            <div
              key={card}
              aria-hidden="true"
              className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm"
            >
              <div className="h-5 w-48 rounded bg-canvas" />
              <div className="h-4 w-48 rounded bg-canvas" />
              <div className="h-44 rounded bg-canvas" />
            </div>
          ))}
        </div>
      </div>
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
 * Desktop: container max-w-[960px], pt-16, header banner + grid 3 cols (2+1).
 * Mobile: single column with fixed header, max-w-[375px], cards p-4 gap-3.
 */
export function ProfileView() {
  const profileQuery = useStudentProfile();

  if (profileQuery.isPending) return <ProfileSkeleton />;

  if (profileQuery.isError) {
    return (
      <main id="main" className="w-full max-w-[960px] mx-auto pt-16 p-8">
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
      <main id="main" className="w-full max-w-[960px] mx-auto pt-16 p-8">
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
    <main id="main" className="w-full min-h-screen pt-16 p-8">
      <div className="w-full max-w-[960px] mx-auto flex flex-col gap-6">
        {/* ===== Profile Header Banner ===== */}
        <div className="animate-hero-fade motion-reduce:animate-none bg-white border border-[#E2E8F0] rounded-xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden">
          {/* Top gradient bar */}
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#2563EB] via-[#60A5FA] to-[#93C5FD]"></div>

          <div className="flex items-center gap-4 pt-1">
            {/* Avatar */}
            <div className="w-16 h-16 rounded-full bg-[#EFF6FF] border-2 border-[#BAE6FD] text-[#1D4ED8] flex items-center justify-center font-bold text-xl shadow-inner shrink-0">
              {profile.fullName.charAt(0).toUpperCase()}{profile.fullName.split(' ')[1]?.charAt(0)?.toUpperCase() || ''}
            </div>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[24px] sm:text-[28px] leading-[34px] font-bold text-[#0F172A] tracking-[-0.02em]">
                  {profile.fullName}
                </h1>
                {/* Status badge */}
                <span className="inline-flex items-center gap-1 bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-semibold rounded-full px-2.5 py-0.5 select-none">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#047857]"></span>
                  Mahasiswa Aktif
                </span>
              </div>
              <p className="text-[14px] leading-[20px] text-[#475569]">
                Kelola data diri dan keamanan akun mahasiswa Anda
              </p>
            </div>
          </div>

          {/* Semester chip */}
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] sm:self-center bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2 rounded-lg shrink-0">
            <svg className="w-4 h-4 text-[#2563EB]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
            <span>Semester Genap 2024/2025</span>
          </div>
        </div>

        {/* ===== Main Content Grid ===== */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left/Main Column: Data Diri & Ubah Kata Sandi (2 cols span) */}
          <div className="lg:col-span-2 flex flex-col gap-6 min-h-0">
            {/* Card 1: Data diri */}
            <div
              className="animate-card-enter motion-reduce:animate-none"
              style={{ "--stagger": 0 } as CSSProperties}
            >
              <ProfileForm profile={profile} />
            </div>

            {/* Card 2: Ubah Kata Sandi */}
            <div
              className="animate-card-enter motion-reduce:animate-none"
              style={{ "--stagger": 1 } as CSSProperties}
            >
              <ChangePasswordCard />
            </div>
          </div>

          {/* Right Column: Keamanan Akun & Keluar */}
          <div className="flex flex-col gap-6 min-h-0">
            {/* Keamanan Akun Card */}
            <div
              className="animate-card-enter motion-reduce:animate-none"
              style={{ "--stagger": 2 } as CSSProperties}
            >
              <SecurityCard profile={profile} />
            </div>

            {/* Card 3: Keluar */}
            <div
              className="animate-card-enter motion-reduce:animate-none"
              style={{ "--stagger": 3 } as CSSProperties}
            >
              <LogoutCard />
            </div>
          </div>
        </div>
      </div>
    </main>
  );

  // Mobile layout (hidden on desktop)
  const mobileLayout = (
    <main id="main" className="flex-1 flex flex-col relative w-full pt-0 pb-safe min-h-[100dvh]">
      {/* Page Header - persis model mobile penyelenggara, full width responsif */}
      <header className="sticky top-0 z-30 w-full bg-gradient-to-r from-blue-600 via-primary to-blue-700 text-white pt-3.5 pb-4.5 px-5 rounded-b-3xl shadow-lg shadow-blue-900/15 border-b border-blue-500/20 mb-5">
        <div className="flex flex-col gap-1 max-w-xl mx-auto">
          <h1 className="font-h2 text-h2 text-white font-bold tracking-tight">
            Profil
          </h1>
          <p className="font-small text-small text-blue-100 leading-snug">
            Kelola data diri dan keamanan akun mahasiswa Anda
          </p>
        </div>
      </header>

      <div className="flex flex-col w-full max-w-[375px] sm:max-w-md mx-auto px-4 pb-6 space-y-4">

        {/* Stacked Cards */}
        <div className="flex flex-col space-y-4">
          {/* Card 1: Data Diri */}
          <div
            className="animate-card-enter motion-reduce:animate-none"
            style={{ "--stagger": 0 } as CSSProperties}
          >
            <ProfileForm profile={profileQuery.data!} mobile />
          </div>

          {/* Card 2: Ubah Kata Sandi */}
          <div
            className="animate-card-enter motion-reduce:animate-none"
            style={{ "--stagger": 1 } as CSSProperties}
          >
            <ChangePasswordCard mobile />
          </div>

          {/* Card 3: Keamanan Akun */}
          <div
            className="animate-card-enter motion-reduce:animate-none"
            style={{ "--stagger": 2 } as CSSProperties}
          >
            <SecurityCard profile={profileQuery.data!} mobile />
          </div>

          {/* Card 4: Keluar */}
          <div
            className="animate-card-enter motion-reduce:animate-none"
            style={{ "--stagger": 3 } as CSSProperties}
          >
            <LogoutCard mobile />
          </div>
        </div>
      </div>

      {/* Bottom Navigation - Shared StudentBottomNav */}
      <StudentBottomNav />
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