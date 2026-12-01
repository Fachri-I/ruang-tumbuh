"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { CategoryBadge } from "@/components/shared/category-badge";
import { DateTime } from "@/components/shared/date-time";
import { EventPoster } from "@/components/shared/event-poster";
import { ResponsiveTable } from "@/components/shared/responsive-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { OrganizerEventListItem } from "@/lib/types/contracts";
import { cn } from "@/lib/utils";

export interface EventStatusTableProps {
  events: OrganizerEventListItem[];
  onCancel: (event: OrganizerEventListItem) => void;
  onDelete: (event: OrganizerEventListItem) => void;
}

function EventIdentity({ event }: { event: OrganizerEventListItem }) {
  return (
    <div className="flex items-center gap-[var(--space-3)] text-left">
      <div className="w-24 shrink-0">
        {event.category ? (
          <EventPoster
            category={event.category}
            posterUrl={event.posterUrl}
            title={event.title}
            sizes="96px"
            className="rounded-[var(--radius-md)]"
            iconClassName="size-6"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex aspect-video w-full items-center justify-center rounded-[var(--radius-md)] bg-canvas text-text-subtle"
          >
            <CalendarDays className="size-6" strokeWidth={1.75} />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-[var(--space-1)]">
        <div className="flex flex-wrap items-center gap-[var(--space-1)]">
          {event.category ? (
            <CategoryBadge category={event.category} />
          ) : (
            <span className="inline-flex items-center rounded-[var(--radius-full)] bg-canvas px-[var(--space-2)] py-0.5 text-label font-semibold text-text-muted">
              Belum dikategorikan
            </span>
          )}
          {event.requiresSelection ? (
            <span className="inline-flex items-center rounded-[var(--radius-full)] bg-primary-soft px-[var(--space-2)] py-0.5 text-label font-semibold text-primary-ink">
              Dengan seleksi
            </span>
          ) : null}
        </div>
        <p className="truncate text-h4 font-semibold text-text">
          {event.title}
        </p>
      </div>
    </div>
  );
}

function Schedule({ event }: { event: OrganizerEventListItem }) {
  if (!event.eventDate) {
    return <span className="text-text-muted">Belum dijadwalkan</span>;
  }

  return (
    <DateTime
      value={event.eventDate}
      mode="full"
      className="whitespace-nowrap text-text-muted"
    />
  );
}

function Registrants({ event }: { event: OrganizerEventListItem }) {
  return (
    <div className="flex flex-col gap-[var(--space-1)]">
      <span className="whitespace-nowrap font-medium text-text">
        {event.maxQuota === null
          ? "Belum diatur"
          : `${event.currentRegistered} / ${event.maxQuota}`}
      </span>
      {event.pendingCount > 0 ? (
        <span className="whitespace-nowrap text-label text-info-ink">
          {event.pendingCount} menunggu seleksi
        </span>
      ) : null}
    </div>
  );
}

function EventActions({
  event,
  onCancel,
  onDelete,
}: {
  event: OrganizerEventListItem;
  onCancel: (event: OrganizerEventListItem) => void;
  onDelete: (event: OrganizerEventListItem) => void;
}) {
  const isDraft = event.displayStatus === "DRAFT";
  const isPublished =
    event.displayStatus !== "DRAFT" &&
    event.displayStatus !== "ENDED" &&
    event.displayStatus !== "CANCELLED";

  return (
    <div className="flex flex-wrap items-center justify-start gap-[var(--space-2)] md:justify-end">
      {!isDraft ? (
        <Link
          href={`/organizer/events/${event.id}/registrations`}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
          aria-label={`Pendaftar ${event.title}`}
        >
          Pendaftar
        </Link>
      ) : null}

      {isDraft || isPublished ? (
        <Link
          href={`/organizer/events/${event.id}/edit`}
          className={buttonVariants({ variant: "secondary", size: "sm" })}
          aria-label={`Edit ${event.title}`}
        >
          Edit
        </Link>
      ) : null}

      {isDraft ? (
        <Button
          type="button"
          variant="danger-outline"
          size="sm"
          onClick={() => onDelete(event)}
          aria-label={`Hapus ${event.title}`}
        >
          Hapus
        </Button>
      ) : null}

      {isPublished ? (
        <Button
          type="button"
          variant="danger-outline"
          size="sm"
          onClick={() => onCancel(event)}
          aria-label={`Batalkan ${event.title}`}
        >
          Batalkan
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Tabel acara P-12 (FRONTEND 5.4): poster, kategori, judul, jadwal, pendaftar,
 * status, dan aksi menurut `displayStatus`. Di bawah 768 px setiap baris
 * menjadi kartu lewat `ResponsiveTable`.
 */
export function EventStatusTable({
  events,
  onCancel,
  onDelete,
}: EventStatusTableProps) {
  return (
    <ResponsiveTable
      rows={events}
      rowKey={(event) => event.id}
      caption="Daftar acara yang Anda kelola"
      className={cn("rounded-[var(--radius-xl)]")}
      renderMobileCard={(event) => (
        <div className="flex flex-col gap-3">
          {/* Header Kartu: Poster, Info & Status */}
          <div className="flex items-start gap-3">
            <div className="w-20 sm:w-24 shrink-0">
              {event.category ? (
                <EventPoster
                  category={event.category}
                  posterUrl={event.posterUrl}
                  title={event.title}
                  sizes="96px"
                  className="rounded-lg aspect-video w-full"
                  iconClassName="size-5"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex aspect-video w-full items-center justify-center rounded-lg bg-canvas text-text-subtle"
                >
                  <CalendarDays className="size-5" strokeWidth={1.75} />
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {event.category ? (
                    <CategoryBadge category={event.category} />
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-canvas px-2 py-0.5 text-[11px] font-semibold text-text-muted">
                      Belum dikategorikan
                    </span>
                  )}
                  {event.requiresSelection ? (
                    <span className="inline-flex items-center rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary-ink">
                      Seleksi
                    </span>
                  ) : null}
                </div>
                <StatusBadge kind="event" value={event.displayStatus} />
              </div>
              <h3 className="line-clamp-2 text-sm sm:text-base font-bold text-text leading-snug">
                {event.title}
              </h3>
            </div>
          </div>

          {/* Baris Jadwal & Pendaftar */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-border/50 text-xs sm:text-small text-text-muted">
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-subtle font-medium">Jadwal:</span>
              <Schedule event={event} />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-subtle font-medium">Pendaftar:</span>
              <Registrants event={event} />
            </div>
          </div>

          {/* Baris Tombol Aksi */}
          <div className="pt-2 border-t border-border/50 flex justify-end">
            <EventActions
              event={event}
              onCancel={onCancel}
              onDelete={onDelete}
            />
          </div>
        </div>
      )}
      columns={[
        {
          key: "event",
          header: "Acara",
          cell: (event) => <EventIdentity event={event} />,
        },
        {
          key: "schedule",
          header: "Jadwal",
          cell: (event) => <Schedule event={event} />,
        },
        {
          key: "registrants",
          header: "Pendaftar",
          cell: (event) => <Registrants event={event} />,
        },
        {
          key: "status",
          header: "Status",
          cell: (event) => (
            <StatusBadge kind="event" value={event.displayStatus} />
          ),
        },
        {
          key: "actions",
          header: "Aksi",
          headerClassName: "text-right",
          cell: (event) => (
            <EventActions
              event={event}
              onCancel={onCancel}
              onDelete={onDelete}
            />
          ),
        },
      ]}
    />
  );
}
