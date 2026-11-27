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
 * Halaman ini dirender di dalam AppShell (header + sidebar + bottom nav).
 * Kita hanya render konten utama (page header + 3 kartu).
 */
export function ProfileView() {
  const profileQuery = useStudentProfile();

  if (profileQuery.isPending) return <ProfileSkeleton />;

  if (profileQuery.isError) {
    return (
      <main id="main" className="w-full max-w-3xl mx-auto px-4 py-8">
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
      <main id="main" className="w-full max-w-3xl mx-auto px-4 py-8">
        <div className="flex flex-col gap-1 text-center py-12">
          <p className="text-h3 font-bold text-text">Profil tidak ditemukan</p>
          <p className="text-body text-text-muted">
            Data profil tidak tersedia. Silakan hubungi dukungan.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="w-full max-w-3xl mx-auto px-4 py-8">
      {/* Page Header */}
      <div className="flex flex-col gap-1 mb-6">
        <h1 className="text-h1 font-bold tracking-tight text-text">Profil</h1>
        <p className="text-body text-text-muted">
          Kelola data diri dan keamanan akun mahasiswa Anda
        </p>
      </div>

      {/* Stacked Cards */}
      <div className="flex flex-col gap-4">
        {/* Card 1: Data Diri */}
        <ProfileForm profile={profile} />

        {/* Card 2: Ubah Kata Sandi */}
        <ChangePasswordCard />

        {/* Card 3: Keluar */}
        <LogoutCard />
      </div>
    </main>
  );
}