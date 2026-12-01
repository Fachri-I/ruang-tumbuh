"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { OrganizerPageHeader } from "@/components/shared/organizer-page-header";
import { Pagination } from "@/components/shared/pagination";
import { TabFilter } from "@/components/shared/tab-filter";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import type { OrganizerEventListItem } from "@/lib/types/contracts";
import { readOrganizerEventCounts } from "../api";
import { useDeleteEvent, useOrganizerEvents } from "../hooks";
import {
  ORGANIZER_EVENTS_TABS,
  organizerEventsHref,
  parseOrganizerEventsPage,
  parseOrganizerEventsTab,
  type OrganizerEventsTab,
} from "../page-params";
import { CancelEventDialog } from "./cancel-event-dialog";
import { EventStatusTable } from "./event-status-table";

interface Notice {
  tone: "success" | "danger";
  message: string;
}

function EventTableSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-[var(--space-3)]"
    >
      <span className="sr-only">Memuat acara…</span>
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          aria-hidden="true"
          className="flex items-center gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-4)] shadow-sm"
        >
          <div className="h-14 w-24 animate-pulse rounded-[var(--radius-md)] bg-border" />
          <div className="flex flex-1 flex-col gap-[var(--space-2)]">
            <div className="h-4 w-24 animate-pulse rounded-full bg-border" />
            <div className="h-5 w-2/3 animate-pulse rounded bg-border" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-border" />
          </div>
        </div>
      ))}
    </div>
  );
}

function locationState(): { tab: OrganizerEventsTab; page: number } {
  const params = new URLSearchParams(window.location.search);

  return {
    tab: parseOrganizerEventsTab(params.get("tab") ?? undefined),
    page: parseOrganizerEventsPage(params.get("page") ?? undefined),
  };
}

/**
 * P-12 (FRONTEND 5.4): tab status dari `displayStatus`, tabel acara, aksi
 * menurut status, dialog pembatalan dengan alasan wajib, dan hapus draf.
 * Tab serta halaman disimpan pada query string agar dapat dibuka ulang.
 */
export function OrganizerEventsView() {
  const [tab, setTab] = useState<OrganizerEventsTab>("all");
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] =
    useState<OrganizerEventListItem | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<OrganizerEventListItem | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const events = useOrganizerEvents({
    tab: tab === "all" ? undefined : tab,
    page,
  });
  const remove = useDeleteEvent();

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

  const result = events.data;
  const meta = result?.meta;
  const counts = meta ? readOrganizerEventCounts(meta) : null;

  // Halaman di luar jangkauan (mis. setelah menghapus draf terakhir pada
  // halaman terakhir) diarahkan ke halaman terakhir.
  useEffect(() => {
    if (meta && meta.totalPages > 0 && page > meta.totalPages) {
      const lastPage = meta.totalPages;

      setPage(lastPage);
      window.history.replaceState(null, "", organizerEventsHref(tab, lastPage));
    }
  }, [meta, page, tab]);

  function goToTab(next: OrganizerEventsTab) {
    setTab(next);
    setPage(1);
    setNotice(null);
    window.history.pushState(null, "", organizerEventsHref(next, 1));
  }

  function goToPage(next: number) {
    setPage(next);
    window.history.pushState(null, "", organizerEventsHref(tab, next));
  }

  async function handleDelete() {
    if (!deleteTarget) return;

    setNotice(null);

    try {
      await remove.mutateAsync(deleteTarget.id);
      setNotice({ tone: "success", message: "Draf dihapus." });
    } catch (error) {
      setNotice({
        tone: "danger",
        message:
          error instanceof ApiError
            ? error.message
            : "Gagal menghapus draf. Coba lagi.",
      });
    }
  }

  const tabs = ORGANIZER_EVENTS_TABS.map((item) => ({
    value: item.value,
    label: item.label,
    count: counts ? counts[item.value] : undefined,
  }));

  const totalItems = counts?.all ?? meta?.totalItems ?? 0;
  const empty = result !== undefined && result.data.length === 0;

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] pt-0 pb-[var(--space-8)] md:py-[var(--space-8)]"
    >
      <OrganizerPageHeader
        title="Acara saya"
        subtitle="Kelola acara, pantau pendaftar, dan atur status publikasi."
        action={
          totalItems > 0 ? (
            <Link
              href="/organizer/events/new"
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "hidden md:inline-flex shrink-0 gap-1.5 bg-surface text-primary-ink border-transparent hover:bg-primary-soft shadow-sm",
              )}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                add
              </span>
              <span>Buat acara</span>
            </Link>
          ) : undefined
        }
      />

      <div className="mt-[var(--space-6)]">
        <TabFilter
          tabs={tabs}
          value={tab}
          onChange={(value) => goToTab(value as OrganizerEventsTab)}
          ariaLabel="Filter status acara"
        />
      </div>

      {notice ? (
        <div className="mt-[var(--space-4)]">
          <Alert tone={notice.tone}>{notice.message}</Alert>
        </div>
      ) : null}

      <div className="mt-[var(--space-6)]">
        {events.isPending ? (
          <EventTableSkeleton />
        ) : events.isError && !result ? (
          <ErrorState
            error={
              events.error instanceof ApiError
                ? events.error
                : { message: "Gagal memuat acara. Coba lagi." }
            }
            onRetry={() => void events.refetch()}
          />
        ) : empty ? (
          tab === "all" || totalItems === 0 ? (
            <EmptyState
              icon={<CalendarDays aria-hidden="true" className="size-6" />}
              title="Belum ada acara"
              description="Mulai buat dan publikasikan acara kampus pertama Anda."
              action={
                <Link href="/organizer/events/new" className={buttonVariants()}>
                  Buat acara
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={<CalendarDays aria-hidden="true" className="size-6" />}
              title="Tidak ada acara dengan status ini"
              description="Coba pilih tab lain untuk melihat acara Anda."
              action={
                <Button variant="secondary" onClick={() => goToTab("all")}>
                  Lihat semua
                </Button>
              }
            />
          )
        ) : result ? (
          <EventStatusTable
            events={result.data}
            onCancel={(event) => {
              setNotice(null);
              setCancelTarget(event);
            }}
            onDelete={(event) => {
              setNotice(null);
              setDeleteTarget(event);
            }}
          />
        ) : null}
      </div>

      {meta && meta.totalItems > 0 && meta.totalPages > 1 ? (
        <div className="mt-[var(--space-8)]">
          <Pagination meta={{ ...meta, page }} onPage={goToPage} />
        </div>
      ) : null}

      <CancelEventDialog
        event={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onCancelled={({ notifiedCount }) => {
          setNotice({
            tone: "success",
            message:
              notifiedCount > 0
                ? `Acara dibatalkan. ${notifiedCount} pemberitahuan masuk antrean.`
                : "Acara dibatalkan.",
          });
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus draf?"
        description="Draf tidak dapat dikembalikan. Hanya draf yang dapat dihapus."
        confirmLabel="Hapus"
        tone="danger"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </main>
  );
}
