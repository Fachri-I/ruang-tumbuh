import Link from "next/link";
import { EventPoster } from "@/components/shared/event-poster";
import { formatDateTime } from "@/lib/format/datetime";
import type { OrganizerEventListItem } from "@/lib/types/contracts";

export interface RecentEventsProps {
  events: OrganizerEventListItem[];
}

/**
 * Baris acara terbaru P-19: draf menuju editor, acara lain menuju daftar
 * pendaftar. Tampilan mengikuti desain referensi desktop/index.html dan mobile-375/index.html.
 * 
 * Desktop: List layout with gradient box on left (w-20 h-[45px])
 * Mobile: Card layout with full-width gradient image (aspect-[16/9])
 */
export function RecentEvents({ events }: RecentEventsProps) {
  const getStatusBadge = (displayStatus: string) => {
    if (displayStatus === "DRAFT") {
      return (
        <span
          className="inline-flex items-center px-space-sm py-0.5 rounded-full bg-cat-lainnya-bg text-cat-lainnya-ink font-label text-label"
        >
          Draf
        </span>
      );
    }
    // OPEN / PUBLISHED / CLOSED / CANCELLED
    return (
      <span
        className="inline-flex items-center px-space-sm py-0.5 rounded-full bg-success-bg text-success-ink font-label text-label"
      >
        Dibuka
      </span>
    );
  };

  const getCategoryGradient = (category: string | null | undefined) => {
    if (!category) return "from-cat-seminar-from to-cat-seminar-to";
    switch (category) {
      case "WORKSHOP":
        return "from-cat-workshop-from to-cat-workshop-to";
      case "KEPANITIAAN":
        return "from-cat-kepanitiaan-from to-cat-kepanitiaan-to";
      case "SEMINAR":
      default:
        return "from-cat-seminar-from to-cat-seminar-to";
    }
  };

  const getCategoryIcon = (category: string | null | undefined) => {
    if (!category) return "co_present";
    switch (category) {
      case "WORKSHOP":
        return "brush";
      case "KEPANITIAAN":
        return "badge";
      case "SEMINAR":
      default:
        return "co_present";
    }
  };

  const getCategoryLabel = (category: string | null | undefined) => {
    if (!category) return "Seminar";
    switch (category) {
      case "WORKSHOP":
        return "Workshop";
      case "KEPANITIAAN":
        return "Kepanitiaan";
      case "SEMINAR":
      default:
        return "Seminar";
    }
  };

  const getQuotaText = (current: number, max: number | null) => {
    if (max === null) return "Kuota belum diatur";
    return `${current} / ${max} terisi`;
  };

  const getQuotaPercentage = (current: number, max: number | null) => {
    if (max === null || max === 0) return 0;
    return Math.min(100, Math.round((current / max) * 100));
  };

  return (
    <section aria-labelledby="recent-events-heading">
      <h2
        id="recent-events-heading"
        className="font-h2 text-h2 font-bold text-on-surface mb-space-lg"
      >
        Acara terbaru
      </h2>

      {/* Desktop: List layout */}
      <div className="hidden lg:flex flex-col w-full">
        <div className="bg-surface rounded-xl shadow-sm overflow-hidden flex flex-col">
          {events.map((event, index) => {
            const href =
              event.displayStatus === "DRAFT"
                ? `/organizer/events/${event.id}/edit`
                : `/organizer/events/${event.id}/registrations`;

            const quotaPercentage = getQuotaPercentage(
              event.currentRegistered,
              event.maxQuota
            );
            const categoryGradient = getCategoryGradient(event.category);

            return (
              <Link
                key={event.id}
                href={href}
                className={`flex flex-col lg:flex-row lg:items-center justify-between p-space-lg gap-space-lg hover:bg-canvas transition-colors ${
                  index % 2 === 1
                    ? "bg-surface-container-low/30"
                    : ""
                }`}
              >
                <div className="flex items-center gap-space-lg min-w-0">
                  <div className="w-20 h-[45px] shrink-0 rounded-lg shadow-sm">
                    {event.category ? (
                      <EventPoster
                        category={event.category}
                        posterUrl={event.posterUrl}
                        title={event.title}
                        sizes="80px"
                        className="rounded-lg w-full h-full"
                        iconClassName="size-5"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className={`flex w-full h-full items-center justify-center rounded-lg bg-gradient-to-r ${categoryGradient} shadow-sm`}
                      >
                        <span
                          className="material-symbols-outlined text-[24px] text-white/90"
                          style={{ fontVariationSettings: "'FILL' 0, 'wght' 400" }}
                          aria-hidden="true"
                        >
                          {getCategoryIcon(event.category)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-col gap-[var(--space-1)]">
                    <div className="flex items-center gap-space-sm flex-wrap">
                      <span className="truncate font-h4 text-h4 text-on-surface">
                        {event.title}
                      </span>
                      {getStatusBadge(event.displayStatus)}
                    </div>
                    {event.eventDate ? (
                      <span className="font-body text-body text-text-subtle">
                        {formatDateTime(event.eventDate, "full")}
                      </span>
                    ) : (
                      <span className="font-body text-body text-text-subtle">
                        Belum dijadwalkan
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex w-full shrink-0 flex-col gap-[var(--space-2)] lg:w-60">
                  <div className="flex justify-between items-center">
                    <span className="font-small text-small text-text-muted">
                      {getQuotaText(event.currentRegistered, event.maxQuota)}
                    </span>
                  </div>
                  <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-primary-container h-2 rounded-full transition-all duration-300"
                      style={{ width: `${quotaPercentage}%` }}
                    />
                  </div>
                  {event.pendingCount > 0 ? (
                    <span className="font-small text-small font-medium text-info-ink">
                      {event.pendingCount} menunggu seleksi
                    </span>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Mobile: Card layout with gradient images */}
      <div className="lg:hidden">
        <div className="flex flex-col gap-3">
          {events.map((event) => {
            const href =
              event.displayStatus === "DRAFT"
                ? `/organizer/events/${event.id}/edit`
                : `/organizer/events/${event.id}/registrations`;

            const quotaPercentage = getQuotaPercentage(
              event.currentRegistered,
              event.maxQuota
            );
            const categoryIcon = getCategoryIcon(event.category);
            const categoryLabel = getCategoryLabel(event.category);
            const statusBadgeClass =
              event.displayStatus === "DRAFT"
                ? "bg-[var(--color-cat-lainnya-bg)] text-[var(--color-cat-lainnya-ink)] border-[var(--color-border-strong)]"
                : "bg-success-bg text-success-ink border-success-border";

            return (
              <Link
                key={event.id}
                href={href}
                className="bg-surface rounded-2xl shadow-sm border border-border overflow-hidden flex flex-col transition-all hover:shadow-md"
              >
                <div className="w-full aspect-[16/9] relative flex items-center justify-center p-4">
                  <div
                    className="absolute inset-0 bg-gradient-to-br rounded-2xl"
                    style={{
                      background: `linear-gradient(to bottom right, var(--color-${(event.category || 'SEMINAR').toLowerCase()}-from), var(--color-${(event.category || 'SEMINAR').toLowerCase()}-to))`,
                    }}
                    aria-hidden="true"
                  />
                  {/* Status badge overlay */}
                  <div className="absolute top-3 left-3 z-10">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold shadow-sm ${statusBadgeClass}`}
                    >
                      {event.displayStatus === "DRAFT" ? "Draf" : "Dibuka"}
                    </span>
                  </div>
                  {/* Category icon and label */}
                  <div className="relative flex flex-col items-center justify-center text-white/90 gap-1.5 z-10">
                    <span
                      className="material-symbols-outlined text-[36px] text-white opacity-95"
                      style={{ fontVariationSettings: "'FILL' 0, 'wght' 400" }}
                      aria-hidden="true"
                    >
                      {categoryIcon}
                    </span>
                    <span className="text-xs font-medium tracking-wide uppercase text-white/80">
                      {categoryLabel}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex flex-col flex-1">
                  <h3 className="text-[16px] font-bold text-on-surface leading-snug line-clamp-2 mb-2">
                    {event.title}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-text-muted mb-3.5">
                    <span
                      className="material-symbols-outlined text-[15px] text-text-subtle flex-shrink-0"
                      style={{ fontVariationSettings: "'FILL' 0, 'wght' 400" }}
                      aria-hidden="true"
                    >
                      event
                    </span>
                    <span className="truncate">
                      {event.eventDate
                        ? formatDateTime(event.eventDate, "full")
                        : "Belum dijadwalkan"}
                    </span>
                  </div>
                  <div className="mt-auto pt-3 border-t border-border/70">
                    <div className="flex justify-between items-center text-xs mb-1.5">
                      <span className="text-text-subtle">Kuota</span>
                      <span className="font-medium text-slate-500">
                        {getQuotaText(event.currentRegistered, event.maxQuota)}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[var(--color-border)] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary-container rounded-full transition-all"
                        style={{ width: `${quotaPercentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}