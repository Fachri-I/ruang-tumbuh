"use client";

import { IdCard } from "lucide-react";
import { ErrorState } from "@/components/feedback/error-state";
import { EmailVerificationBanner } from "@/features/auth/components/email-verification-banner";
import { ApiError } from "@/lib/api/errors";
import { useStudentProfile } from "../hooks";
import { ChangePasswordCard } from "./change-password-card";
import { LogoutCard } from "./logout-card";
import { ProfileForm } from "./profile-form";

function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-[var(--space-6)]"
    >
      <span className="sr-only">Memuat profil…</span>
      {[0, 1, 2].map((card) => (
        <div
          key={card}
          aria-hidden="true"
          className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
        >
          <div className="h-6 w-1/3 animate-pulse rounded bg-border" />
          <div className="h-11 w-full animate-pulse rounded-[var(--radius-lg)] bg-border" />
          <div className="h-11 w-full animate-pulse rounded-[var(--radius-lg)] bg-border" />
        </div>
      ))}
    </div>
  );
}

/**
 * P-10 (FRONTEND 3.1, CSR): kartu data diri (A-13/A-14), ubah kata sandi
 * (A-10), dan keluar (A-06). Banner verifikasi email muncul selama
 * `emailVerifiedAt` masih kosong (FRONTEND 9.3).
 */
export function ProfileView() {
  const profileQuery = useStudentProfile();

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <header className="flex flex-col gap-[var(--space-2)]">
        <span
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-primary-ink"
        >
          <IdCard className="size-6" />
        </span>
        <h1 className="text-h1 font-bold tracking-tight text-text">Profil</h1>
        <p className="max-w-2xl text-body text-text-muted">
          Kelola data diri dan keamanan akun mahasiswa Anda.
        </p>
      </header>

      <div className="mt-[var(--space-6)] flex max-w-[720px] flex-col gap-[var(--space-6)]">
        {profileQuery.isPending ? <ProfileSkeleton /> : null}

        {profileQuery.isError ? (
          <ErrorState
            error={
              profileQuery.error instanceof ApiError
                ? profileQuery.error
                : { message: "Gagal memuat profil. Coba lagi." }
            }
            onRetry={() => void profileQuery.refetch()}
          />
        ) : null}

        {profileQuery.data ? (
          <>
            {profileQuery.data.emailVerifiedAt ? null : (
              <EmailVerificationBanner email={profileQuery.data.email} />
            )}

            <ProfileForm profile={profileQuery.data} />
            <ChangePasswordCard />
            <LogoutCard />
          </>
        ) : null}
      </div>
    </main>
  );
}
