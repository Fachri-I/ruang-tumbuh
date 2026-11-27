import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { CategoryBadge } from "@/components/shared/category-badge";
import { DateTime } from "@/components/shared/date-time";
import { EventPoster } from "@/components/shared/event-poster";
import { QuotaMeter } from "@/components/shared/quota-meter";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import type { OrganizerEventListItem } from "@/lib/types/contracts";

export interface RecentEventsProps {
  events: OrganizerEventListItem[];
}

/**
 * Baris acara terbaru P-19: draf menuju editor, acara lain menuju daftar
 * pendaftar. Kuota ditampilkan lewat `QuotaMeter` agar konsisten dengan P-12
 * dan P-14 (FRONTEND 5.1).
 */
export function RecentEvents({ events }: RecentEventsProps) {
  return (
    <section aria-labelledby="recent-events-heading">
      <div className="flex items-center justify-between gap-[var(--space-3)]">
        <h2
          id="recent-events-heading"
          className="text-h2 font-bold tracking-tight text-text"
        >
          Acara terbaru
        </h2>
        <Link
          href="/organizer/events"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          Lihat semua
        </Link>
      </div>

      <ul className="mt-[var(--space-4)] flex flex-col divide-y divide-border overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-sm">
        {events.map((event) => {
          const href =
            event.displayStatus === "DRAFT"
              ? `/organizer/events/${event.id}/edit`
              : `/organizer/events/${event.id}/registrations`;

          return (
            <li
              key={event.id}
              className="flex flex-col gap-[var(--space-4)] p-[var(--space-4)] transition-colors hover:bg-canvas lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="flex min-w-0 items-center gap-[var(--space-4)]">
                <div className="w-20 shrink-0">
                  {event.category ? (
                    <EventPoster
                      category={event.category}
                      posterUrl={event.posterUrl}
                      title={event.title}
                      sizes="80px"
                      className="rounded-[var(--radius-md)]"
                      iconClassName="size-5"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex aspect-video w-full items-center justify-center rounded-[var(--radius-md)] bg-canvas text-text-subtle"
                    >
                      <CalendarDays className="size-5" strokeWidth={1.75} />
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
                    <StatusBadge kind="event" value={event.displayStatus} />
                  </div>
                  <Link
                    href={href}
                    aria-label={`Buka ${event.title}`}
                    className="truncate text-h4 font-semibold text-text hover:text-primary-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {event.title}
                  </Link>
                  {event.eventDate ? (
                    <DateTime
                      value={event.eventDate}
                      mode="full"
                      className="text-small text-text-subtle"
                    />
                  ) : (
                    <span className="text-small text-text-subtle">
                      Belum dijadwalkan
                    </span>
                  )}
                </div>
              </div>

              <div className="flex w-full shrink-0 flex-col gap-[var(--space-2)] lg:w-60">
                {event.maxQuota === null ? (
                  <span className="text-small font-medium text-text-muted">
                    Kuota belum diatur
                  </span>
                ) : (
                  <QuotaMeter
                    current={event.currentRegistered}
                    max={event.maxQuota}
                  />
                )}
                {event.pendingCount > 0 ? (
                  <span className="text-small font-medium text-info-ink">
                    {event.pendingCount} menunggu seleksi
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
