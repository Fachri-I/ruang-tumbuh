"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Ticket } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { Pagination } from "@/components/shared/pagination";
import { DateTime } from "@/components/shared/date-time";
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
import { cn } from "@/lib/utils";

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
 * Mobile registration card matching design-stitch mobile:
 * p-4 gap-3, font-micro badges, font-h4 title, font-small organiser,
 * custom SVG calendar, h-11 action buttons.
 */
function MobileRegistrationCard({
  registration,
  onCancel,
}: {
  registration: StudentRegistration;
  onCancel: (registration: StudentRegistration) => void;
}) {
  const { event } = registration;
  const eventCancelled =
    event.status === "CANCELLED" || event.displayStatus === "CANCELLED";
  const registered =
    registration.status === "REGISTERED" || registration.status === "ATTENDED";
  const canViewTicket = !eventCancelled && registered;
  const canCancel =
    !eventCancelled &&
    (registration.status === "PENDING" ||
      registration.status === "REGISTERED") &&
    event.displayStatus !== "ENDED";
  const canReregister =
    !eventCancelled &&
    registration.status === "CANCELLED" &&
    event.displayStatus === "OPEN";

  const getRegistrationStatusLabel = (
    status: string,
    requiresSelection: boolean,
  ) => {
    switch (status) {
      case "PENDING":
        return "Menunggu";
      case "REGISTERED":
        return requiresSelection ? "Diterima" : "Terdaftar";
      case "REJECTED":
        return "Ditolak";
      case "ATTENDED":
        return requiresSelection ? "Diterima" : "Terdaftar";
      case "CANCELLED":
        return "Dibatalkan";
      default:
        return status;
    }
  };

  const getStatusBadgeClass = (status: string, requiresSelection: boolean) => {
    switch (status) {
      case "PENDING":
        return "bg-warning-bg border border-warning-border text-warning-ink";
      case "REGISTERED":
        return requiresSelection
          ? "bg-success-bg border border-success-border text-success-ink"
          : "bg-success-bg border border-success-border text-success-ink";
      case "ATTENDED":
        return requiresSelection
          ? "bg-success-bg border border-success-border text-success-ink"
          : "bg-success-bg border border-success-border text-success_ink";
      case "REJECTED":
        return "bg-danger-bg border border-danger-border text-danger";
      case "CANCELLED":
        return "bg-cat-lainnya-bg border border-border-strong text-cat-lainnya-ink";
      default:
        return "bg-surface-container-high text-text-muted border border-border";
    }
  };

  const statusLabel = getRegistrationStatusLabel(
    registration.status,
    event.requiresSelection,
  );
  const statusBadgeClass = getStatusBadgeClass(
    registration.status,
    event.requiresSelection,
  );

  const categoryToneMap: Record<string, string> = {
    SEMINAR: "bg-cat-seminar-bg text-cat-seminar-ink",
    WORKSHOP: "bg-cat-workshop-bg text-cat-workshop-ink",
    KEPANITIAAN: "bg-cat-kepanitiaan-bg text-cat-kepanitiaan-ink",
    LAINNYA: "bg-cat-lainnya-bg text-cat-lainnya-ink",
  };
  const categoryLabelMap: Record<string, string> = {
    SEMINAR: "Seminar",
    WORKSHOP: "Workshop",
    KEPANITIAAN: "Kepanitiaan",
    LAINNYA: "Lainnya",
  };

  return (
    <article
      className="bg-surface border border-border rounded-2xl shadow-sm p-4 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "inline-flex items-center font-micro text-micro rounded-full px-2.5 py-1",
            categoryToneMap[event.category],
          )}
        >
          {categoryLabelMap[event.category] ?? event.category}
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={cn(
              "font-micro text-micro rounded-full px-2.5 py-0.5",
              statusBadgeClass,
            )}
          >
            {statusLabel}
          </span>
          {event.requiresSelection && registration.status !== "CANCELLED" && (
            <span className="bg-info-bg border border-info-border text-info-ink font-micro text-micro rounded-full px-2.5 py-0.5">
              Dengan seleksi
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col">
        <h2 className="font-h4 text-h4 text-text">
          <Link
            href={`/events/${event.id}`}
            className="rounded-md hover:text-primary-ink transition-colors"
          >
            {event.title}
          </Link>
        </h2>
        <span className="font-small text-small text-text-muted mt-0.5">
          {event.organizer.name}
        </span>
      </div>

      <div className="flex flex-col gap-1.5 text-text-muted font-small text-small">
        <div className="flex items-center gap-1.5">
          <svg
            className="w-4 h-4 text-text-subtle shrink-0"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            viewBox="0 0 24 24"
          >
            <rect height="18" rx="2" ry="2" width="18" x="3" y="4" />
            <line x1="16" x2="16" y1="2" y2="6" />
            <line x1="8" x2="8" y1="2" y2="6" />
            <line x1="3" x2="21" y1="10" y2="10" />
          </svg>
          <span className="truncate">
            Acara: <DateTime value={event.eventDate} mode="full" />
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-text-subtle">
          <span className="truncate">
            Didaftarkan:{" "}
            <DateTime value={registration.registrationDate} mode="date" />
          </span>
        </div>
      </div>

      {eventCancelled ? (
        <div
          className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 flex flex-col gap-1"
          role="alert"
        >
          <p className="font-semibold text-sm text-[#B91C1C]">
            Acara dibatalkan
          </p>
          <p className="text-sm text-[#B91C1C]">
            {event.cancellationReason?.trim() ||
              "Penyelenggara membatalkan kegiatan ini."}
          </p>
        </div>
      ) : null}

      {!eventCancelled && registration.status === "REJECTED" ? (
        <div className="bg-canvas border border-border rounded-lg p-3">
          <p className="font-small text-small text-text-muted">
            Catatan penyelenggara:{""}
            {registration.decisionNote?.trim() ||
              "Penyelenggara tidak menyertakan catatan."}
          </p>
        </div>
      ) : null}

      {!eventCancelled &&
      registration.status === "CANCELLED" &&
      !canReregister ? (
        <p className="font-small text-xs text-[#94A3B8]">
          Pendaftaran acara ini tidak dapat dilanjutkan saat ini.
        </p>
      ) : null}

      {!eventCancelled && (canViewTicket || canCancel || canReregister) ? (
        <div className="pt-1 flex items-center gap-2">
          {canViewTicket ? (
            <Link
              href={`/student/registrations/${registration.id}`}
              className="flex-1 h-11 bg-primary-container text-on-primary font-h4 text-h4 rounded-xl flex items-center justify-center hover:bg-primary-hover transition-colors"
            >
              Lihat tiket
            </Link>
          ) : null}
          {canReregister ? (
            <Link
              href={`/events/${event.id}`}
              className="flex-1 h-11 bg-surface border border-border text-text font-h4 text-h4 rounded-xl flex items-center justify-center hover:bg-canvas transition-colors"
            >
              Daftar lagi
            </Link>
          ) : null}
          {canCancel ? (
            <Button
              size="sm"
              className="flex-1 h-11 bg-surface border border-danger text-danger font-h4 text-h4 rounded-xl flex items-center justify-center hover:bg-danger-bg transition-colors"
              onClick={() => onCancel(registration)}
            >
              Batalkan
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/**
 * P-08 (FRONTEND 5.3): tab status, kartu pendaftaran grid, batalkan, daftar lagi,
 * serta state acara dibatalkan dan ditolak. Tab dan halaman disimpan pada
 * query string agar dapat dibuka ulang/di-bookmark.
 *
 * Desain mengikuti:
 * - Desktop: `docs/design-stitch/mahasiswa/P-08_pendaftaran-saya/desktop/index.html`
 * - Mobile: `docs/design-stitch/mahasiswa/P-08_pendaftaran-saya/mobile-375/index.html`
 *
 * Desktop Card: bg-surface border border-border rounded-2xl shadow-sm p-6 gap-6
 * Mobile Card: bg-surface border border-border rounded-2xl shadow-sm p-4 gap-3
 * Tabs Desktop: Pill bg-primary-container text-on-primary font-h4 text-h4 px-4 py-2
 * Tabs Mobile: Horizontal scroll, font-label text-label px-3 py-1.5 rounded-full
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
    <>
      {/* ============================================================
         DESKTOP LAYOUT
         ============================================================ */}
      <section className="hidden lg:block">
        <main
          id="main"
          className="mx-auto w-full max-w-[1200px] px-6 py-8"
        >
          {/* Page Header */}
          <header className="flex flex-col gap-2">
            <h1 className="font-h1 text-h1 text-text">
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
                className={cn(
                  "font-bold text-sm rounded-full px-4 py-2 transition-colors",
                  tabItem.value === tab
                    ? "bg-primary-container text-on-primary"
                    : "bg-surface text-text-muted border border-border hover:bg-surface-container-low",
                )}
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
        </main>
      </section>

      {/* ============================================================
         MOBILE LAYOUT
         ============================================================ */}
      <section className="lg:hidden">
        <main className="flex-1 flex flex-col relative w-full pt-16 pb-safe bg-canvas min-h-[100dvh]">
          {/* Fixed Header */}
          <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl pt-safe shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            <div className="h-16 px-margin flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <button
                  aria-label="Kembali"
                  className="w-11 h-11 -ml-space-xs flex items-center justify-center text-text hover:text-primary transition-colors"
                  onClick={() => window.history.back()}
                  type="button"
                >
                  <span className="material-symbols-outlined text-[22px]">arrow_back</span>
                </button>
                <div className="flex flex-col">
                  <span className="text-text font-h4 font-bold tracking-tight leading-none">
                    Ruang Tumbuh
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

          <div className="flex flex-col w-full max-w-[375px] mx-auto pb-20 px-margin">
            {/* Page Title */}
            <div className="mb-4">
              <h1 className="font-h2 text-h2 text-text">
                Pendaftaran saya
              </h1>
            </div>

            {/* Horizontal Scroll Tabs */}
            <div className="flex space-x-2 overflow-x-auto no-scrollbar mb-4 -mx-margin px-margin">
              {tabItems.map((tabItem) => (
                <button
                  key={tabItem.value}
                  type="button"
                  role="tab"
                  aria-selected={tabItem.value === tab}
                  onClick={() => goToTab(tabItem.value as RegistrationTab)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 font-label text-label transition-colors",
                    tabItem.value === tab
                      ? "bg-primary-container text-on-primary"
                      : "bg-surface border border-border text-text-muted hover:bg-canvas",
                  )}
                >
                  {tabItem.label} {tabItem.count !== undefined && (
                    <span className="ml-1">{tabItem.count}</span>
                  )}
                </button>
              ))}
            </div>

            {/* Cards */}
            <div className="flex flex-col space-y-3">
              {sessionQuery.isPending ||
              (isStudent &&
                (registrations.isPending || registrations.isPlaceholderData)) ? (
                <div className="grid grid-cols-1 gap-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="bg-surface border border-border rounded-2xl shadow-sm p-4 flex flex-col gap-3 animate-pulse"
                    >
                      <div className="h-4 w-1/3 animate-pulse rounded bg-border" />
                      <div className="h-4 w-3/4 animate-pulse rounded bg-border" />
                      <div className="h-11 w-full animate-pulse rounded-lg bg-border" />
                    </div>
                  ))}
                </div>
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
                result.data.map((registration) => (
                  <MobileRegistrationCard
                    key={registration.id}
                    registration={registration}
                    onCancel={(target) => {
                      setNotice(null);
                      setCancelTarget(target);
                    }}
                  />
                ))
              ) : null}
            </div>
          </div>

          {/* Bottom Navigation */}
          <nav className="fixed bottom-0 left-0 right-0 z-50 pb-safe bg-surface/80 backdrop-blur-xl shadow-[0_-1px_8px_rgba(0,0,0,0.04)]">
            <div className="h-14 px-margin grid grid-cols-3">
              <Link
                href="/student/registrations"
                className={cn(
                  "flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-colors",
                  tab === "all" ? "text-primary-ink" : "text-text-muted",
                )}
              >
                <span className="material-symbols-outlined text-[22px]">confirmation_number</span>
                <span className="font-micro text-micro font-semibold">
                  Pendaftaran Saya
                </span>
              </Link>
              <Link
                href="/"
                className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-text-muted transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">explore</span>
                <span className="font-micro text-micro font-semibold">
                  Katalog
                </span>
              </Link>
              <Link
                href="/student/profile"
                className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-text-muted transition-colors"
              >
                <span className="material-symbols-outlined text-[22px]">person</span>
                <span className="font-micro text-micro font-semibold">
                  Profil
                </span>
              </Link>
            </div>
          </nav>
        </main>
      </section>

      {/* ConfirmDialog (shared between desktop and mobile) */}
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
    </>
  );
}
