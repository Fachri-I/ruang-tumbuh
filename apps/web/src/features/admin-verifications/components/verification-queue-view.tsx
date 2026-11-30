"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Timer, TriangleExclamationPoint } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { Pagination } from "@/components/shared/pagination";
import { TabFilter } from "@/components/shared/tab-filter";
import { buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { readAdminQueueCounters } from "../api";
import { useAdminVerificationQueue } from "../hooks";
import {
  ADMIN_VERIFICATION_TABS,
  adminQueueHref,
  parseAdminQueuePage,
  parseAdminVerificationTab,
  type AdminVerificationTab,
} from "../page-params";
import { VerificationQueueTable } from "./verification-queue-table";

const EMPTY_COPY: Record<
  AdminVerificationTab,
  { title: string; description: string }
> = {
  PENDING: {
    title: "Tidak ada pengajuan",
    description:
      "Semua pengajuan sudah ditinjau. Antrean baru akan muncul di sini.",
  },
  NEED_MORE_DOCS: {
    title: "Tidak ada pengajuan dengan status ini",
    description:
      "Belum ada pengajuan yang menunggu dokumen tambahan dari penyelenggara.",
  },
  APPROVED: {
    title: "Belum ada pengajuan terverifikasi",
    description: "Pengajuan yang disetujui akan tercatat di tab ini.",
  },
  REJECTED: {
    title: "Belum ada pengajuan ditolak",
    description: "Pengajuan yang ditolak akan tercatat di tab ini.",
  },
};

function QueueSkeletons() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-[var(--space-3)]"
    >
      <span className="sr-only">Memuat antrean verifikasi…</span>
      {[0, 1, 2, 3].map((item) => (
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

function locationState(): { tab: AdminVerificationTab; page: number } {
  const params = new URLSearchParams(window.location.search);

  return {
    tab: parseAdminVerificationTab(params.get("status") ?? undefined),
    page: parseAdminQueuePage(params.get("page") ?? undefined),
  };
}

/**
 * P-15 (UIUX P-15): peringatan SLA, tab status dengan hitungan, tabel
 * pengajuan, dan paginasi. Tanpa aksi batch dan tanpa penghapusan; tinjauan
 * dilakukan di P-16.
 */
export function VerificationQueueView() {
  const [tab, setTab] = useState<AdminVerificationTab>("PENDING");
  const [page, setPage] = useState(1);

  const queue = useAdminVerificationQueue({ status: tab, page });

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

  const result = queue.data;
  const meta = result?.meta;
  const counters = readAdminQueueCounters(meta);

  useEffect(() => {
    if (meta && meta.totalPages > 0 && page > meta.totalPages) {
      const lastPage = meta.totalPages;

      setPage(lastPage);
      window.history.replaceState(null, "", adminQueueHref(tab, lastPage));
    }
  }, [meta, page, tab]);

  function goToTab(next: AdminVerificationTab) {
    setTab(next);
    setPage(1);
    window.history.pushState(null, "", adminQueueHref(next, 1));
  }

  function goToPage(next: number) {
    setPage(next);
    window.history.pushState(null, "", adminQueueHref(tab, next));
  }

  const tabs = ADMIN_VERIFICATION_TABS.map((item) => ({
    value: item.value,
    label: item.label,
    count: counters ? counters.counts[item.value] : undefined,
  }));

  const empty = result !== undefined && result.data.length === 0;
  const copy = EMPTY_COPY[tab];

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <header className="flex flex-col gap-[var(--space-4)] lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-col gap-[var(--space-2)]">
          <h1 className="text-h2 md:text-h1 font-bold tracking-tight text-text">
            Antrean verifikasi
          </h1>
          <p className="max-w-2xl text-small md:text-body text-text-muted">
            Kelola dan tinjau berkas legalitas pendaftaran organisasi mitra
            kampus.
          </p>
        </div>
        <p className="inline-flex shrink-0 items-center gap-[var(--space-2)] self-start rounded-[var(--radius-xl)] border border-border bg-surface px-[var(--space-4)] py-[var(--space-2)] text-small md:text-body text-text-muted shadow-sm">
          <Timer aria-hidden="true" className="size-4 text-primary-ink" />
          SLA Target:
          <span className="font-semibold text-text">2 Hari Kerja</span>
        </p>
      </header>

      {counters && counters.overdueCount > 0 ? (
        <div className="mt-[var(--space-6)]">
          <Alert
            tone="warning"
            title="Perhatian SLA"
            action={
              <span className="inline-flex items-center gap-[var(--space-1)] rounded-[var(--radius-full)] border border-warning-border bg-surface px-[var(--space-3)] py-[var(--space-1)] text-label font-semibold text-warning-ink">
                <TriangleExclamationPoint
                  aria-hidden="true"
                  className="size-4"
                />
                Prioritas tinggi
              </span>
            }
          >
            {counters.overdueCount} pengajuan melewati 2 hari kerja.
          </Alert>
        </div>
      ) : null}

      <div className="mt-[var(--space-6)]">
        <TabFilter
          tabs={tabs}
          value={tab}
          onChange={(value) => goToTab(value as AdminVerificationTab)}
          ariaLabel="Filter status pengajuan verifikasi"
        />
      </div>

      <div className="mt-[var(--space-6)]">
        {queue.isPending && !result ? (
          <QueueSkeletons />
        ) : queue.isError && !result ? (
          <ErrorState
            error={
              queue.error instanceof ApiError
                ? queue.error
                : { message: "Gagal memuat antrean. Coba lagi." }
            }
            onRetry={() => void queue.refetch()}
          />
        ) : empty ? (
          <EmptyState
            icon={<Timer aria-hidden="true" className="size-6" />}
            title={copy.title}
            description={copy.description}
            action={
              tab !== "PENDING" ? (
                <button
                  type="button"
                  onClick={() => goToTab("PENDING")}
                  className={buttonVariants({ variant: "secondary" })}
                >
                  Lihat pengajuan menunggu
                </button>
              ) : undefined
            }
          />
        ) : result ? (
          <VerificationQueueTable items={result.data} />
        ) : null}
      </div>

      {meta && meta.totalItems > 0 ? (
        <div className="mt-[var(--space-4)] flex flex-col items-center justify-between gap-[var(--space-3)] sm:flex-row">
          <p className="text-small md:text-body text-text-muted">
            Menampilkan{" "}
            <strong className="font-semibold text-text">
              {meta.totalItems}
            </strong>{" "}
            pengajuan
          </p>
          {meta.totalPages > 1 ? (
            <Pagination meta={{ ...meta, page }} onPage={goToPage} />
          ) : null}
        </div>
      ) : null}

      <p className="mt-[var(--space-8)]">
        <Link
          href="/"
          className="inline-flex items-center gap-[var(--space-1)] text-small md:text-body font-semibold text-primary-ink underline-offset-2 hover:underline"
        >
          Kembali ke analitik
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </p>
    </main>
  );
}
