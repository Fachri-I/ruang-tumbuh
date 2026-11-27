"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, TriangleExclamationPoint, Users } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { Pagination } from "@/components/shared/pagination";
import { TabFilter } from "@/components/shared/tab-filter";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import type { Registrant } from "@/lib/types/contracts";
import { readRegistrantCounts, readRegistrantEvent } from "../api";
import { useRegistrants } from "../hooks";
import {
  REGISTRANT_TABS,
  parseRegistrantPage,
  parseRegistrantTab,
  registrantHref,
  registrantTabLabel,
  type RegistrantTab,
} from "../page-params";
import {
  AcceptRegistrantDialog,
  RejectRegistrantDialog,
} from "./registrant-decision-dialog";
import { ExportButtons } from "./export-buttons";
import { RegistrantAnswersDialog } from "./registrant-answers-dialog";
import { RegistrantSummaryCards } from "./registrant-summary-cards";
import { RegistrantTable } from "./registrant-table";

interface Notice {
  tone: "success" | "danger";
  message: string;
}

function RegistrantSkeletons() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-[var(--space-3)]"
    >
      <span className="sr-only">Memuat pendaftar…</span>
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          aria-hidden="true"
          className="flex items-center gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-4)] shadow-sm"
        >
          <div className="size-10 animate-pulse rounded-[var(--radius-full)] bg-border" />
          <div className="flex flex-1 flex-col gap-[var(--space-2)]">
            <div className="h-4 w-1/3 animate-pulse rounded bg-border" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-border" />
          </div>
        </div>
      ))}
    </div>
  );
}

function locationState(): {
  tab: RegistrantTab;
  page: number;
} {
  const params = new URLSearchParams(window.location.search);

  return {
    tab: parseRegistrantTab(params.get("status") ?? undefined),
    page: parseRegistrantPage(params.get("page") ?? undefined),
  };
}

/**
 * P-14 (FRONTEND 5.6): judul acara, empat kartu ringkasan dari `counts` dan
 * `meta.event`, tab status, tabel pendaftar, Terima/Tolak untuk `PENDING`
 * pada acara seleksi, "Lihat jawaban", serta ekspor CSV/Excel. Tab dan
 * halaman disimpan pada query string.
 */
export function OrganizerRegistrantsView({ eventId }: { eventId: string }) {
  const [tab, setTab] = useState<RegistrantTab>("all");
  const [page, setPage] = useState(1);
  const [answersTarget, setAnswersTarget] = useState<Registrant | null>(null);
  const [acceptTarget, setAcceptTarget] = useState<Registrant | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Registrant | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const registrants = useRegistrants(eventId, {
    status: tab === "all" ? undefined : tab,
    page,
  });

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
  }, [eventId]);

  const result = registrants.data;
  const meta = result?.meta;
  const counts = meta ? readRegistrantCounts(meta) : null;
  const event = meta ? readRegistrantEvent(meta) : null;
  const requiresSelection = event?.requiresSelection ?? false;
  const quotaFull =
    event !== null &&
    event.maxQuota !== null &&
    event.currentRegistered >= event.maxQuota;

  // Halaman di luar jangkauan (mis. setelah keputusan terakhir pada halaman
  // terakhir) diarahkan ke halaman terakhir agar daftar tidak tampak kosong.
  useEffect(() => {
    if (meta && meta.totalPages > 0 && page > meta.totalPages) {
      const lastPage = meta.totalPages;

      setPage(lastPage);
      window.history.replaceState(
        null,
        "",
        registrantHref(eventId, tab, lastPage),
      );
    }
  }, [eventId, meta, page, tab]);

  function goToTab(next: RegistrantTab) {
    setTab(next);
    setPage(1);
    setNotice(null);
    window.history.pushState(null, "", registrantHref(eventId, next, 1));
  }

  function goToPage(next: number) {
    setPage(next);
    window.history.pushState(null, "", registrantHref(eventId, tab, next));
  }

  const tabs = REGISTRANT_TABS.map((item) => ({
    value: item.value,
    label: registrantTabLabel(item.value, requiresSelection),
    count: counts ? counts[item.value] : undefined,
  }));

  const totalItems = counts?.all ?? meta?.totalItems ?? 0;
  const empty = result !== undefined && result.data.length === 0;
  const notFound =
    registrants.error instanceof ApiError && registrants.error.status === 404;

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-[var(--space-1)] text-small text-text-muted"
      >
        <Link
          href="/organizer/events"
          className="rounded-[var(--radius-sm)] hover:text-primary-ink hover:underline"
        >
          Acara saya
        </Link>
        <ChevronRight aria-hidden="true" className="size-4 text-text-subtle" />
        <span aria-current="page" className="font-semibold text-text">
          Pendaftar
        </span>
      </nav>

      <header className="mt-[var(--space-3)] flex flex-col gap-[var(--space-4)] md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-col gap-[var(--space-2)]">
          <h1 className="text-balance text-h1 font-bold tracking-tight text-text">
            {event ? `Pendaftar: ${event.title}` : "Pendaftar acara"}
          </h1>
          <p className="max-w-2xl text-body text-text-muted">
            {event
              ? `${requiresSelection ? "Dengan seleksi" : "Tanpa seleksi"} · ${
                  event.maxQuota === null
                    ? "Kuota belum diatur"
                    : `Kapasitas ${event.maxQuota} peserta`
                }`
              : "Kelola seleksi dan pantau pendaftar acara Anda."}
          </p>
        </div>

        {event ? (
          <div className="shrink-0">
            <ExportButtons
              eventId={eventId}
              status={tab === "all" ? undefined : tab}
            />
          </div>
        ) : null}
      </header>

      {event && counts ? (
        <div className="mt-[var(--space-6)]">
          <RegistrantSummaryCards counts={counts} event={event} />
        </div>
      ) : null}

      {quotaFull && requiresSelection ? (
        <div className="mt-[var(--space-4)]">
          <Alert
            tone="warning"
            title="Kuota sudah penuh"
            action={
              <TriangleExclamationPoint aria-hidden="true" className="size-5" />
            }
          >
            Pendaftar yang menunggu tidak dapat diterima sampai ada kursi
            kosong.
          </Alert>
        </div>
      ) : null}

      <div className="mt-[var(--space-6)]">
        <TabFilter
          tabs={tabs}
          value={tab}
          onChange={(value) => goToTab(value as RegistrantTab)}
          ariaLabel="Filter status pendaftar"
        />
      </div>

      {notice ? (
        <div className="mt-[var(--space-4)]">
          <Alert tone={notice.tone}>{notice.message}</Alert>
        </div>
      ) : null}

      <div className="mt-[var(--space-6)]">
        {registrants.isPending && !result ? (
          <RegistrantSkeletons />
        ) : notFound ? (
          <EmptyState
            icon={<Users aria-hidden="true" className="size-6" />}
            title="Acara tidak ditemukan"
            description="Acara ini tidak ada atau bukan milik organisasi Anda."
            action={
              <Link href="/organizer/events" className={buttonVariants()}>
                Kembali ke acara saya
              </Link>
            }
          />
        ) : registrants.isError && !result ? (
          <ErrorState
            error={
              registrants.error instanceof ApiError
                ? registrants.error
                : { message: "Gagal memuat pendaftar. Coba lagi." }
            }
            onRetry={() => void registrants.refetch()}
          />
        ) : empty ? (
          tab === "all" || totalItems === 0 ? (
            <EmptyState
              icon={<Users aria-hidden="true" className="size-6" />}
              title="Belum ada pendaftar"
              description="Pendaftar yang mendaftar pada acara ini akan muncul di sini."
            />
          ) : (
            <EmptyState
              icon={<Users aria-hidden="true" className="size-6" />}
              title="Tidak ada pendaftar dengan status ini"
              description="Coba pilih tab lain untuk melihat pendaftar acara ini."
              action={
                <Button variant="secondary" onClick={() => goToTab("all")}>
                  Lihat semua
                </Button>
              }
            />
          )
        ) : result && event ? (
          <RegistrantTable
            registrants={result.data}
            requiresSelection={requiresSelection}
            currentRegistered={event.currentRegistered}
            maxQuota={event.maxQuota}
            onViewAnswers={(registrant) => setAnswersTarget(registrant)}
            onAccept={(registrant) => {
              setNotice(null);
              setAcceptTarget(registrant);
            }}
            onReject={(registrant) => {
              setNotice(null);
              setRejectTarget(registrant);
            }}
          />
        ) : null}
      </div>

      {meta && meta.totalItems > 0 && meta.totalPages > 1 ? (
        <div className="mt-[var(--space-8)]">
          <Pagination meta={{ ...meta, page }} onPage={goToPage} />
        </div>
      ) : null}

      <RegistrantAnswersDialog
        registrant={answersTarget}
        schema={event?.dynamicFormSchema ?? []}
        requiresSelection={requiresSelection}
        onClose={() => setAnswersTarget(null)}
      />

      <AcceptRegistrantDialog
        eventId={eventId}
        registrant={acceptTarget}
        currentRegistered={event?.currentRegistered ?? 0}
        maxQuota={event?.maxQuota ?? null}
        onClose={() => setAcceptTarget(null)}
        onDecided={(registrant) => {
          setNotice({
            tone: "success",
            message: `${registrant.student.fullName} diterima. Email konfirmasi masuk antrean.`,
          });
        }}
      />

      <RejectRegistrantDialog
        eventId={eventId}
        registrant={rejectTarget}
        currentRegistered={event?.currentRegistered ?? 0}
        maxQuota={event?.maxQuota ?? null}
        onClose={() => setRejectTarget(null)}
        onDecided={(registrant) => {
          setNotice({
            tone: "success",
            message: `${registrant.student.fullName} ditolak. Email pemberitahuan masuk antrean.`,
          });
        }}
      />
    </main>
  );
}
