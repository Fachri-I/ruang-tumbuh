import Link from "next/link";
import type { ReactNode } from "react";
import type { EventDetail } from "@/lib/types/contracts";
import { DateTime } from "@/components/shared/date-time";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { CATEGORY_LABELS } from "@/lib/format/category";
import { STATUS_LABELS, STATUS_TONE } from "@/lib/format/status-labels";
import { cn } from "@/lib/utils";

/** Tautan kembali ke katalog (UIUX P-02) — persis design-stitch. */
export function EventBreadcrumb() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 font-h4 text-primary-ink hover:underline transition-all"
    >
      <span className="material-symbols-outlined text-[20px] select-none" aria-hidden="true">
        arrow_back
      </span>
      <span>Kembali ke katalog</span>
    </Link>
  );
}

const EVENT_STATUS_TONE_CLASS: Record<string, string> = {
  success: "bg-success-bg text-success-ink border border-success-border",
  warning: "bg-warning-bg text-warning-ink border border-warning-border",
  danger: "bg-danger-bg text-danger-ink border border-danger-border",
  info: "bg-info-bg text-info-ink border border-info-border",
  neutral: "bg-canvas text-text-muted border border-border",
};

/** Badge kategori — persis design-stitch (px-3 py-1 rounded-full desktop, px-2.5 py-0.5 mobile). */
function CategoryBadge({ category }: { category: EventDetail["category"] }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center px-3 py-1 font-label text-label rounded-full select-none md:px-3 md:py-1 px-2.5 py-0.5 md:text-label md:text-label text-[12px] font-semibold",
        "bg-[var(--color-cat-" + category.toLowerCase() + "-bg)] text-[var(--color-cat-" + category.toLowerCase() + "-ink)]"
      )}
    >
      {CATEGORY_LABELS[category]}
    </span>
  );
}

/** Badge status event — persis design-stitch (shadow inset, tanpa titik). */
function EventStatusBadge({ status }: { status: EventDetail["displayStatus"] }) {
  const label = STATUS_LABELS.event[status];
  const tone = STATUS_TONE.event[status];
  const toneClass = EVENT_STATUS_TONE_CLASS[tone];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center px-3 py-1 font-label text-label rounded-full select-none shadow-[inset_0_0_0_1px] md:px-3 md:py-1 px-2.5 py-0.5 text-[12px] font-semibold",
        toneClass
      )}
    >
      {label}
    </span>
  );
}

/** Badge "Dengan seleksi" — persis design-stitch. */
function SelectionBadge() {
  return (
    <span className="inline-flex shrink-0 items-center px-3 py-1 font-label text-label rounded-full select-none shadow-[inset_0_0_0_1px] md:px-3 md:py-1 px-2.5 py-0.5 text-[12px] font-semibold bg-info-bg text-info-ink border border-info-border">
      Dengan seleksi
    </span>
  );
}

function InfoRow({
  iconName,
  label,
  children,
  isMobile = false,
}: {
  iconName: "calendar_today" | "location_on" | "corporate_fare";
  label: string;
  children: ReactNode;
  isMobile?: boolean;
}) {
  return (
    <div className={cn("flex items-start min-w-0", isMobile ? "gap-3" : "gap-3.5")}>
      <span
        className={cn(
          "material-symbols-outlined text-text-subtle shrink-0",
          isMobile ? "text-[20px] mt-0.5" : "text-[20px]"
        )}
        aria-hidden="true"
      >
        {iconName}
      </span>
      <div className="flex flex-col">
        <span className={cn("font-micro text-micro text-text-subtle uppercase tracking-wider", isMobile ? "text-text-muted" : "text-text-subtle")}>
          {label}
        </span>
        <span className={cn("font-body text-body", isMobile ? "font-semibold text-text" : "font-medium text-text mt-0.5")}>
          {children}
        </span>
      </div>
    </div>
  );
}

/**
 * Kolom utama P-02: poster 16:9 dengan overlay gradient + ikon,
 * kategori/status pills persis design-stitch, judul, info card dengan
 * divider bg-canvas, dan deskripsi Markdown yang disanitasi (S-15).
 * Dirender Server Component agar HTML sudah lengkap di ISR.
 */
export function EventDetailContent({ event }: { event: EventDetail }) {
  const IconComponent = event.category === "SEMINAR" ? "menu_book" :
    event.category === "WORKSHOP" ? "palette" :
    event.category === "KEPANITIAAN" ? "groups" : "event";

  return (
    <article className="flex min-w-0 flex-1 flex-col gap-[var(--space-8)]">
      <div className="flex flex-col gap-6">
        {/* Poster 16:9 — persis design-stitch */}
        <div
          className={cn(
            "relative w-full overflow-hidden shadow-sm",
            "aspect-video rounded-xl bg-gradient-to-br from-cat-seminar-from to-cat-seminar-to"
          )}
        >
          {event.posterUrl ? (
            <img
              src={event.posterUrl}
              alt={`Poster ${event.title}`}
              className="absolute inset-0 w-full h-full object-cover"
              loading="eager"
            />
          ) : (
            <>
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/10 pointer-events-none"
              />
              <div
                className={cn(
                  "absolute inset-0 flex items-center justify-center",
                  "w-20 h-20 rounded-2xl bg-surface/10 backdrop-blur-sm flex items-center justify-center text-on-primary shadow-sm"
                )}
              >
                <span
                  className="material-symbols-outlined text-[44px] select-none"
                  aria-hidden="true"
                >
                  {IconComponent}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Category, Status, & "Dengan seleksi" pills row — persis design-stitch */}
        <div className="flex flex-wrap items-center gap-2.5 md:gap-2.5 gap-2">
          <CategoryBadge category={event.category} />
          <EventStatusBadge status={event.displayStatus} />
          {event.requiresSelection && <SelectionBadge />}
        </div>

        {/* Title — persis design-stitch: desktop font-h1 text-h1, mobile font-h2 text-[24px] leading-[32px] */}
        <h1
          className={cn(
            "font-bold text-text",
            "md:font-h1 md:text-h1 font-h2 text-[24px] leading-[32px] tracking-[-0.02em]"
          )}
        >
          {event.title}
        </h1>
      </div>

      {/* Info Card — persis design-stitch */}
      <section
        aria-label="Informasi acara"
        className={cn(
          "bg-surface rounded-xl shadow-sm shadow-slate-900/5 flex flex-col",
          "md:p-5 md:gap-4 p-4 gap-3.5 mt-5",
          "md:border-0 border border-border"
        )}
      >
        <InfoRow
          iconName="calendar_today"
          label="Waktu"
          children={<DateTime value={event.eventDate} mode="full" />}
          isMobile
        />
        <div className="h-px bg-canvas w-full" />
        <InfoRow
          iconName="location_on"
          label="Lokasi"
          children={event.location}
          isMobile
        />
        <div className="h-px bg-canvas w-full" />
        <InfoRow
          iconName="corporate_fare"
          label="Penyelenggara"
          children={event.organizer.name}
          isMobile
        />
      </section>

      {/* Description Section — persis design-stitch */}
      <section
        aria-labelledby="event-about-heading"
        className={cn(
          "flex flex-col",
          "md:gap-4 md:pt-2 gap-3 mt-6"
        )}
      >
        <h2
          id="event-about-heading"
          className={cn(
            "font-bold text-text",
            "md:font-h2 md:text-h2 font-h3 text-[24px]"
          )}
        >
          Tentang kegiatan
        </h2>
        {event.description.trim() ? (
          <div
            className={cn(
              "flex flex-col gap-4 font-body-lg text-body-lg text-text-muted leading-relaxed",
              "md:gap-4 gap-3 text-[16px] leading-[24px]"
            )}
          >
            <MarkdownContent source={event.description} className="text-text-muted" />
          </div>
        ) : (
          <p className="font-body-lg text-body-lg text-text-muted leading-relaxed">
            Penyelenggara belum menuliskan deskripsi kegiatan.
          </p>
        )}
      </section>
    </article>
  );
}
