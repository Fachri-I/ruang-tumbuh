"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ticket } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { Pagination } from "@/components/shared/pagination";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmailVerificationBanner } from "@/features/auth/components/email-verification-banner";
import { useSession } from "@/features/auth/hooks";
import { ApiError } from "@/lib/api/errors";
import type { StudentRegistration } from "@/lib/types/contracts";
import { readRegistrationCounts } from "../api";
import { useCancelRegistration, useMyRegistrations } from "../hooks";
import {
  REGISTRATION_TABS,
  parseRegistrationPage,
  parseRegistrationTab,
  registrationHref,
  type RegistrationTab,
} from "../page-params";
import { RegistrationRow } from "./registration-row";

interface Notice {
  tone: "success" | "danger";
  message: string;
}

function RegistrationSkeletons() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid grid-cols-1 md:grid-cols-2 gap-6"
    >
      <span className="sr-only">Memuat pendaftaran…</span>
      {[0, 1, 2, 3].map((item) => (
        <div
          key={item}
          aria-hidden="true"
          className="bg-surface border border-border rounded-2xl shadow-sm p-6 flex flex-col justify-between gap-6"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="h-5 w-20 animate-pulse rounded-full bg-border" />
              <div className="h-5 w-24 animate-pulse rounded-full bg-border" />
            </div>
            <div className="h-6 w-2/3 animate-pulse rounded bg-border" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-border" />
          </div>
          <div className="flex flex-col gap-2 pt-2 border-t border-border">
            <div className="h-4 w-3/4 animate-pulse rounded bg-border" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-border" />
          </div>
        </div>
      ))}
    </div>
  );
}

function locationState(): { tab: RegistrationTab; page: number } {
  const params = new URLSearchParams(window.location.search);

  return {
    tab: parseRegistrationTab(params.get("status") ?? undefined),
    page: parseRegistrationPage(params.get("page") ?? undefined),
  };
}

/**
 * P-08 (FRONTEND 5.3): tab status, kartu pendaftaran grid, batalkan, daftar lagi,
 * serta state acara dibatalkan dan ditolak. Tab dan halaman disimpan pada
 * query string agar dapat dibuka ulang/di-bookmark.
 *
 * Desain mengikuti:
 * - Desktop: `docs/design-stitch/mahasiswa/P-08_pendaftaran-saya/desktop/index.html`
 * - Grid: `grid-cols-1 md:grid-cols-2 gap-6`
 * - Card: `bg-surface border border-border rounded-2xl shadow-sm p-6 flex flex-col justify-between gap-6`
 * - Tabs: Pill dengan active `bg-primary-container text-on-primary`, inactive `bg-surface text-text-muted border border-border`
 */
export function RegistrationsView() {
  const sessionQuery = useSession();
  const session = sessionQuery.data ?? null;
  const isStudent = session?.accountType === "STUDENT";

  const [tab, setTab] = useState<RegistrationTab>("all");
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<StudentRegistration | null>(
    null,
  );
  const [notice, setNotice] = useState<Notice | null>(null);

  const registrations = useMyRegistrations(
    { status: tab === "all" ? undefined : tab, page },
    isStudent,
  );
  const cancel = useCancelRegistration(cancelTarget?.event.id ?? "");

  useEffect(() => {
    const initial = locationState();
    setTab(initial.tab);
    setPage(initial.page);

    function handlePopState() {
      const next = locationState();
      setTab(next.tab);
      setPage(next.page);
    }

    window.addEventListener("popstate", handlePopState);

    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const result = registrations.data;
  const meta = result?.meta;
  const counts = meta ? readRegistrationCounts(meta) : null;

  // Halaman di luar jangkauan (mis. setelah pembatalan) diarahkan ke halaman
  // terakhir agar daftar tidak tampak kosong.
  useEffect(() => {
    if (meta && meta.totalPages > 0 && page > meta.totalPages) {
      const lastPage = meta.totalPages;

      setPage(lastPage);
      window.history.replaceState(null, "", registrationHref(tab, lastPage));
    }
  }, [meta, page, tab]);

  function goToTab(next: RegistrationTab) {
    setTab(next);
    setPage(1);
    setNotice(null);
    window.history.pushState(null, "", registrationHref(next, 1));
  }

  function goToPage(next: number) {
    setPage(next);
    window.history.pushState(null, "", registrationHref(tab, next));
  }

  async function handleCancel() {
    if (!cancelTarget) return;

    setNotice(null);

    try {
      await cancel.mutateAsync(cancelTarget.id);
      setNotice({
        tone: "success",
        message: "Pendaftaran dibatalkan.",
      });
    } catch (error) {
      setNotice({
        tone: "danger",
        message:
          error instanceof ApiError
            ? error.message
            : "Gagal membatalkan pendaftaran. Coba lagi.",
      });
    }
  }

  // Tab items dengan label persis design-stitch
  const tabItems = REGISTRATION_TABS.map((item) => ({
    value: item.value,
    label: item.label,
    count: counts
      ? counts[item.value === "all" ? "all" : item.value]
      : undefined,
  }));

  const totalItems = counts?.all ?? meta?.totalItems ?? 0;
  const empty = result !== undefined && result.data.length === 0;

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[1200px] px-6 py-8"
    >
      {/* Page Header */}
      <header className="flex flex-col gap-2">
        <h1 className="text-[36px] font-extrabold tracking-tight text-[#0F172A]">
          Pendaftaran saya
        </h1>
      </header>

      {session && !session.emailVerified ? (
        <div className="mt-6">
          <EmailVerificationBanner email={session.email} />
        </div>
      ) : null}

      {/* Pill Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {tabItems.map((tabItem) => (
          <button
            key={tabItem.value}
            type="button"
            role="tab"
            aria-selected={tabItem.value === tab}
            onClick={() => goToTab(tabItem.value as RegistrationTab)}
            className={`
              font-bold text-sm rounded-full px-4 py-2 transition-colors
              ${tabItem.value === tab
                ? "bg-[#2563EB] text-white"
                : "bg-white text-[#64748B] border border-[#E2E8F0] hover:bg-[#F8FAFC]"
              }
            `}
          >
            {tabItem.label} {tabItem.count !== undefined && (
              <span className="ml-1">{tabItem.count}</span>
            )}
          </button>
        ))}
      </div>

      {notice ? (
        <div className="mt-4">
          <Alert tone={notice.tone}>{notice.message}</Alert>
        </div>
      ) : null}

      <div className="mt-6">
        {sessionQuery.isPending ||
        (isStudent &&
          (registrations.isPending || registrations.isPlaceholderData)) ? (
          <RegistrationSkeletons />
        ) : registrations.isError && !result ? (
          <ErrorState
            error={
              registrations.error instanceof ApiError
                ? registrations.error
                : { message: "Gagal memuat pendaftaran. Coba lagi." }
            }
            onRetry={() => void registrations.refetch()}
          />
        ) : empty ? (
          tab === "all" || totalItems === 0 ? (
            <EmptyState
              icon={<Ticket aria-hidden="true" className="size-6" />}
              title="Belum ada pendaftaran"
              description="Jelajahi berbagai kegiatan kampus dan daftarkan diri Anda."
              action={
                <Link href="/" className={buttonVariants()}>
                  Lihat katalog
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={<Ticket aria-hidden="true" className="size-6" />}
              title="Tidak ada pendaftaran dengan status ini"
              description="Coba pilih tab lain untuk melihat riwayat pendaftaran Anda."
              action={
                <Button variant="secondary" onClick={() => goToTab("all")}>
                  Lihat semua
                </Button>
              }
            />
          )
        ) : result ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {result.data.map((registration) => (
              <RegistrationRow
                key={registration.id}
                registration={registration}
                onCancel={(target) => {
                  setNotice(null);
                  setCancelTarget(target);
                }}
              />
            ))}
          </div>
        ) : null}
      </div>

      {meta && meta.totalItems > 0 && meta.totalPages > 1 ? (
        <div className="mt-8">
          <Pagination meta={{ ...meta, page }} onPage={goToPage} />
        </div>
      ) : null}

      <ConfirmDialog
        open={cancelTarget !== null}
        title="Batalkan pendaftaran?"
        description={
          cancelTarget?.status === "PENDING"
            ? "Pengajuan seleksi akan dibatalkan dan tidak dapat dikembalikan."
            : "Kursi Anda akan dilepas untuk peserta lain."
        }
        confirmLabel="Ya, batalkan"
        tone="danger"
        onConfirm={handleCancel}
        onClose={() => setCancelTarget(null)}
      />
    </main>
  );
}