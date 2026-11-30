"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { buttonVariants } from "@/components/ui/button";
import { useSession } from "@/features/auth/hooks";
import { ApiError } from "@/lib/api/errors";
import { useOrganizerDashboard } from "../hooks";
import { DashboardStatCards } from "./dashboard-stat-cards";
import { RecentEvents } from "./recent-events";

function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-[var(--space-8)]"
    >
      <span className="sr-only">Memuat dasbor…</span>
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-4"
      >
        {[0, 1, 2, 3].map((card) => (
          <div
            key={card}
            className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm"
          >
            <div className="h-4 w-1/2 animate-pulse rounded bg-border" />
            <div className="h-8 w-1/3 animate-pulse rounded bg-border" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-border" />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="flex flex-col gap-[var(--space-2)]">
        <div className="h-6 w-40 animate-pulse rounded bg-border" />
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="flex items-center gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-4)]"
          >
            <div className="h-12 w-20 animate-pulse rounded-[var(--radius-md)] bg-border" />
            <div className="flex flex-1 flex-col gap-[var(--space-2)]">
              <div className="h-4 w-2/3 animate-pulse rounded bg-border" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-border" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * P-19 dasbor penyelenggara (FRONTEND 3.1, CSR). Sapaan memakai sesi A-07,
 * angka dan acara terbaru berasal dari A-23. Penyelenggara belum `APPROVED`
 * dialihkan layout ke P-11 sebelum halaman ini dirender (D-20).
 * Client-side fallback: jika sesi menunjukkan status bukan APPROVED, redirect ke verifikasi.
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-19_dasbor-penyelenggara/
 */
export function OrganizerDashboardView() {
  const router = useRouter();
  const session = useSession();
  const dashboard = useOrganizerDashboard();
  const displayName = session.data?.displayName ?? "Penyelenggara";

  // Client-side safeguard: jika server-side guard lolos tapi sesi menunjukkan
  // verificationState !== "APPROVED", redirect ke halaman verifikasi.
  // Ini mencegah infinite loop jika ada mismatch antara session dan API status.
  useEffect(() => {
    if (session.data && session.data.accountType === "ORGANIZER") {
      const vState = session.data.verificationState;
      if (vState !== null && vState !== "APPROVED") {
        router.replace("/organizer/verification");
      }
    }
  }, [session.data, router]);

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      {/* Greeting Row - Desktop & Mobile */}
      <header className="flex flex-col gap-[var(--space-4)] sm:flex-row sm:items-center sm:justify-between mb-space-2xl">
        <div className="flex flex-col gap-[var(--space-2)] min-w-0">
          <h1 className="font-h1 text-h1 font-bold text-on-surface truncate sm:text-h1">
            Halo, {displayName}
          </h1>
        </div>
        <Link
          href="/organizer/events/new"
          className="inline-flex items-center justify-center gap-space-sm bg-primary-container hover:bg-primary-hover text-on-primary font-h4 text-h4 px-space-xl py-space-sm rounded-xl min-h-[44px] transition-colors shadow-sm cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-[20px] leading-none" style={{ fontVariationSettings: "'FILL' 0, 'wght' 300" }}>
            add
          </span>
          <span>+ Buat acara</span>
        </Link>
      </header>

      <div className="mt-[var(--space-8)]">
        {dashboard.isPending ? <DashboardSkeleton /> : null}

        {dashboard.isError && !dashboard.data ? (
          <ErrorState
            error={
              dashboard.error instanceof ApiError
                ? dashboard.error
                : { message: "Gagal memuat dasbor. Coba lagi." }
            }
            onRetry={() => void dashboard.refetch()}
          />
        ) : null}

        {dashboard.data ? (
          <div className="flex flex-col gap-[var(--space-8)]">
            <DashboardStatCards counts={dashboard.data.counts} />

            {dashboard.data.recentEvents.length > 0 ? (
              <RecentEvents events={dashboard.data.recentEvents} />
            ) : (
              <section aria-labelledby="recent-events-heading">
                <h2
                  id="recent-events-heading"
                  className="font-h2 text-h2 font-bold text-on-surface mb-space-lg"
                >
                  Acara terbaru
                </h2>
                <EmptyState
                  className="mt-[var(--space-4)]"
                  icon={<CalendarDays aria-hidden="true" className="size-6" />}
                  title="Belum ada acara"
                  description="Mulai publikasikan kegiatan kampus Anda dan jangkau lebih banyak mahasiswa."
                  action={
                    <Link
                      href="/organizer/events/new"
                      className={buttonVariants()}
                    >
                      Buat acara
                    </Link>
                  }
                />
              </section>
            )}
          </div>
        ) : null}
      </div>
    </main>
  );
}