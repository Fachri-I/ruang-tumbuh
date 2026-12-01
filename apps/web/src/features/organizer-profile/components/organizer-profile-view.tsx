"use client";

import type { CSSProperties } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { OrganizerPageHeader } from "@/components/shared/organizer-page-header";
import { ApiError } from "@/lib/api/errors";
import { useOrganizerProfile } from "../hooks";
import { OrganizerIdentityCard } from "./organizer-identity-card";
import { OrganizerChangePasswordCard } from "./organizer-change-password-card";
import { OrganizerSecurityCard } from "./organizer-security-card";
import { OrganizerLogoutCard } from "./organizer-logout-card";

function ProfileSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid grid-cols-1 lg:grid-cols-3 gap-6"
    >
      <span className="sr-only">Memuat profil…</span>
      <div className="lg:col-span-2 flex flex-col gap-6">
        {[0, 1].map((card) => (
          <div
            key={card}
            aria-hidden="true"
            className="bg-white rounded-xl p-6 shadow-sm border border-[#E2E8F0] flex flex-col gap-4"
          >
            <div className="h-6 w-1/3 animate-pulse rounded bg-border" />
            <div className="h-11 w-full animate-pulse rounded-lg bg-border" />
            <div className="h-11 w-full animate-pulse rounded-lg bg-border" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-6">
        {[0, 1].map((card) => (
          <div
            key={card}
            aria-hidden="true"
            className="bg-white rounded-xl p-5 shadow-sm border border-[#E2E8F0] flex flex-col gap-4"
          >
            <div className="h-5 w-1/2 animate-pulse rounded bg-border" />
            <div className="h-20 w-full animate-pulse rounded-lg bg-border" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * P-20 profil penyelenggara (FRONTEND 3.1, CSR).
 * Header tetap menggunakan `<OrganizerPageHeader />`, sedangkan konten utama
 * mengikuti tata letak grid 3 kolom (2+1) pada desktop dan stack rapi pada mobile
 * persis seperti Profil Mahasiswa (P-10).
 */
export function OrganizerProfileView() {
  const profileQuery = useOrganizerProfile();

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] pt-0 pb-20 md:py-[var(--space-8)]"
    >
      <OrganizerPageHeader
        title="Profil Penyelenggara"
        subtitle="Kelola identitas organisasi dan kredensial keamanan akun Anda."
      />

      <div className="mt-[var(--space-6)]">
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
            {/* Kolom Kiri (2 cols span di desktop): Identitas Organisasi & Ubah Kata Sandi */}
            <div className="lg:col-span-2 flex flex-col gap-4 lg:gap-6 min-h-0">
              <div
                className="animate-card-enter motion-reduce:animate-none"
                style={{ "--stagger": 0 } as CSSProperties}
              >
                <OrganizerIdentityCard profile={profileQuery.data} />
              </div>

              <div
                className="animate-card-enter motion-reduce:animate-none"
                style={{ "--stagger": 1 } as CSSProperties}
              >
                <OrganizerChangePasswordCard />
              </div>
            </div>

            {/* Kolom Kanan (1 col di desktop): Keamanan Akun & Keluar */}
            <div className="flex flex-col gap-4 lg:gap-6 min-h-0">
              <div
                className="animate-card-enter motion-reduce:animate-none"
                style={{ "--stagger": 2 } as CSSProperties}
              >
                <OrganizerSecurityCard profile={profileQuery.data} />
              </div>

              <div
                className="animate-card-enter motion-reduce:animate-none"
                style={{ "--stagger": 3 } as CSSProperties}
              >
                <OrganizerLogoutCard />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
