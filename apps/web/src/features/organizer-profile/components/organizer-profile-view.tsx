"use client";

import { ErrorState } from "@/components/feedback/error-state";
import { ApiError } from "@/lib/api/errors";
import { useOrganizerProfile } from "../hooks";
import { OrganizerIdentityCard } from "./organizer-identity-card";
import { OrganizerChangePasswordCard } from "./organizer-change-password-card";
import { OrganizerLogoutCard } from "./organizer-logout-card";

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
          className="bg-surface rounded-[var(--radius-xl)] p-[var(--space-6)] shadow-sm border border-border flex flex-col gap-[var(--space-4)]"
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
 * P-20 profil penyelenggara (FRONTEND 3.1, CSR). Terbuka untuk status
 * verifikasi apa pun (D-20): identitas hanya baca dari A-19, lalu kartu ubah
 * kata sandi (A-10) dan keluar (A-06) khusus penyelenggara.
 *
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-20_profil-penyelenggara/desktop/index.html
 */
export function OrganizerProfileView() {
  const profileQuery = useOrganizerProfile();

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[720px] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <header className="flex flex-col gap-[var(--space-2)]">
        <h1 className="font-h1 text-h1 text-[#0F172A]">
          Profil Penyelenggara
        </h1>
        <p className="font-body text-body text-text-muted">
          Kelola identitas organisasi dan kredensial keamanan akun Anda.
        </p>
      </header>

      <div className="mt-[var(--space-6)] flex flex-col gap-[var(--space-6)]">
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
            <OrganizerIdentityCard profile={profileQuery.data} />
            <OrganizerChangePasswordCard />
            <OrganizerLogoutCard />
          </>
        ) : null}
      </div>
    </main>
  );
}
