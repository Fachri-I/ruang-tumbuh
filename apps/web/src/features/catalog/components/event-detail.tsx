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
      className="inline-flex items-center gap-2 text-primary-ink font-body font-semibold text-[14px] hover:underline transition-opacity"
    >
      <span className="material-symbols-outlined text-[20px] select-none" aria-hidden="true">arrow_back</span>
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

/** Badge kategori — persis design-stitch (px-3 py-1 rounded-full). */
function CategoryBadge({ category }: { category: EventDetail["category"] }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center px-3 py-1 font-label text-label rounded-full select-none",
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
        "inline-flex shrink-0 items-center px-3 py-1 font-label text-label rounded-full select-none shadow-[inset_0_0_0_1px]",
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
    <span className="inline-flex shrink-0 items-center px-3 py-1 font-label text-label rounded-full select-none shadow-[inset_0_0_0_1px] bg-info-bg text-info-ink border border-info-border">
      Dengan seleksi
    </span>
  );
}

function InfoRow({
  iconName,
  label,
  children,
}: {
  iconName: "calendar_today" | "location_on" | "corporate_fare";
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3.5">
      <div className="w-9 h-9 rounded-lg bg-canvas flex items-center justify-center text-text-subtle shrink-0" aria-hidden="true">
        <span className="material-symbols-outlined text-[20px] select-none">{iconName}</span>
      </div>
      <div className="flex flex-col min-w-0 pt-0.5">
        <span className="font-micro text-micro text-text-subtle uppercase tracking-wider">{label}</span>
        <span className="font-body text-body text-text font-medium mt-0.5">{children}</span>
      </div>
    </div>
  );
}

/**
 * Kolom utama P-02: poster 16:9 dengan overlay gradient + ikon size-20,
 * kategori/status pills persis design-stitch, judul H1, info card dengan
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
        {/* Poster 16:9 — persis design-stitch: aspect-video, rounded-xl, overlay gradient, ikon size-20 */}
        <div className="relative w-full aspect-video rounded-xl overflow-hidden shadow-sm">
          {event.posterUrl ? (
            <img
              src={event.posterUrl}
              alt={`Poster ${event.title}`}
              className="absolute inset-0 w-full h-full object-cover"
              loading="eager"
            />
          ) : (
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{
                background: `linear-gradient(to bottom right, var(--color-cat-${event.category.toLowerCase()}-from), var(--color-cat-${event.category.toLowerCase()}-to))`
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/10 pointer-events-none" />
              <div className="relative w-20 h-20 rounded-2xl bg-surface/10 backdrop-blur-sm flex items-center justify-center text-white shadow-sm">
                <span className="material-symbols-outlined text-[44px] select-none" aria-hidden="true">{IconComponent}</span>
              </div>
            </div>
          )}
        </div>

        {/* Category, Status, & "Dengan seleksi" pills row — persis design-stitch */}
        <div className="flex flex-wrap items-center gap-2.5">
          <CategoryBadge category={event.category} />
          <EventStatusBadge status={event.displayStatus} />
          {event.requiresSelection && <SelectionBadge />}
        </div>

        {/* Title H1 — persis design-stitch: font-h1 text-h1 */}
        <h1 className="font-h1 text-h1 text-text">
          {event.title}
        </h1>
      </div>

      {/* Info Card — persis design-stitch: bg-surface rounded-xl p-5 shadow-sm shadow-slate-900/5, divider h-px bg-canvas */}
      <section
        aria-label="Informasi acara"
        className="bg-surface rounded-xl p-5 shadow-sm shadow-slate-900/5 flex flex-col gap-4"
      >
        <InfoRow iconName="calendar_today" label="Waktu">
          <DateTime value={event.eventDate} mode="full" />
        </InfoRow>
        <div className="h-px bg-canvas w-full" />
        <InfoRow iconName="location_on" label="Lokasi">
          {event.location}
        </InfoRow>
        <div className="h-px bg-canvas w-full" />
        <InfoRow iconName="corporate_fare" label="Penyelenggara">
          {event.organizer.name}
        </InfoRow>
      </section>

      {/* Description Section — persis design-stitch: pt-2, gap-4, font-h2 text-h2, body-lg leading-relaxed */}
      <section
        aria-labelledby="event-about-heading"
        className="flex flex-col gap-4 pt-2"
      >
        <h2
          id="event-about-heading"
          className="font-h2 text-h2 text-text"
        >
          Tentang kegiatan
        </h2>
        {event.description.trim() ? (
          <div className="flex flex-col gap-4 font-body-lg text-body-lg text-text-muted leading-relaxed">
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
