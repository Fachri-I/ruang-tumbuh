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
      href="/student/katalog"
      className="inline-flex items-center gap-1.5 md:gap-2 text-primary-ink font-body font-semibold text-[14px] md:font-h4 md:text-body hover:underline active:opacity-80 md:active:opacity-100 transition-all"
    >
      <span
        className="material-symbols-outlined text-[18px] md:text-[20px] select-none"
        aria-hidden="true"
      >
        arrow_back
      </span>
      <span>Kembali ke katalog</span>
    </Link>
  );
}

const EVENT_STATUS_TONE_CLASS: Record<
  string,
  { desktop: string; mobile: string }
> = {
  success: {
    desktop:
      "bg-success-bg text-success-ink shadow-[inset_0_0_0_1px] shadow-success-border",
    mobile: "bg-success-bg text-success-ink border border-success-border",
  },
  warning: {
    desktop:
      "bg-warning-bg text-warning-ink shadow-[inset_0_0_0_1px] shadow-warning-border",
    mobile: "bg-warning-bg text-warning-ink border border-warning-border",
  },
  danger: {
    desktop:
      "bg-danger-bg text-danger-ink shadow-[inset_0_0_0_1px] shadow-danger-border",
    mobile: "bg-danger-bg text-danger-ink border border-danger-border",
  },
  info: {
    desktop:
      "bg-info-bg text-info-ink shadow-[inset_0_0_0_1px] shadow-info-border",
    mobile: "bg-info-bg text-info-ink border border-info-border",
  },
  neutral: {
    desktop:
      "bg-canvas text-text-muted shadow-[inset_0_0_0_1px] shadow-border",
    mobile: "bg-canvas text-text-muted border border-border",
  },
};

const CATEGORY_STYLE: Record<
  EventDetail["category"],
  { badge: string; gradient: string }
> = {
  SEMINAR: {
    badge: "bg-[#DBEAFE] text-[#1D4ED8]",
    gradient: "from-[#2563EB] via-[#1D4ED8] to-[#1E40AF]",
  },
  WORKSHOP: {
    badge: "bg-[#F3E8FF] text-[#7E22CE]",
    gradient: "from-[#9333EA] via-[#7E22CE] to-[#6B21A8]",
  },
  KEPANITIAAN: {
    badge: "bg-[#FFEDD5] text-[#C2410C]",
    gradient: "from-[#EA580C] via-[#C2410C] to-[#9A3412]",
  },
  LAINNYA: {
    badge: "bg-[#E2E8F0] text-[#334155]",
    gradient: "from-[#475569] via-[#334155] to-[#1E293B]",
  },
};

const CATEGORY_ICON: Record<EventDetail["category"], string> = {
  SEMINAR: "menu_book",
  WORKSHOP: "palette",
  KEPANITIAAN: "groups",
  LAINNYA: "event",
};

function CategoryBadge({ category }: { category: EventDetail["category"] }) {
  const style = CATEGORY_STYLE[category];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full select-none",
        "px-2.5 py-0.5 text-[12px] font-semibold font-label",
        "md:px-3 md:py-1 md:text-label md:font-label",
        style.badge,
      )}
    >
      {CATEGORY_LABELS[category]}
    </span>
  );
}

/** Badge status — render responsif agar cocok desktop (inset shadow) & mobile (border). */
function StatusBadge({ status }: { status: EventDetail["displayStatus"] }) {
  const label = STATUS_LABELS.event[status];
  const tone = STATUS_TONE.event[status];
  const toneClass =
    EVENT_STATUS_TONE_CLASS[tone] ?? EVENT_STATUS_TONE_CLASS.neutral!;
  return (
    <>
      <span
        className={cn(
          "hidden md:inline-flex shrink-0 items-center px-3 py-1 font-label text-label rounded-full select-none",
          toneClass.desktop,
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "inline-flex md:hidden shrink-0 items-center px-2.5 py-0.5 font-label text-[12px] font-semibold rounded-full select-none",
          toneClass.mobile,
        )}
      >
        {label}
      </span>
    </>
  );
}

function SelectionBadge() {
  return (
    <>
      <span className="hidden md:inline-flex shrink-0 items-center px-3 py-1 bg-info-bg text-info-ink font-label text-label rounded-full shadow-[inset_0_0_0_1px] shadow-info-border select-none">
        Dengan seleksi
      </span>
      <span className="inline-flex md:hidden shrink-0 items-center px-2.5 py-0.5 bg-info-bg text-info-ink border border-info-border font-label text-[12px] font-semibold rounded-full select-none">
        Dengan seleksi
      </span>
    </>
  );
}

function InfoRow({
  iconName,
  mobileIconName,
  label,
  children,
}: {
  iconName: "calendar_today" | "location_on" | "corporate_fare";
  mobileIconName?: "calendar_today" | "location_on" | "apartment";
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 md:gap-3.5 min-w-0">
      <div className="shrink-0 md:w-9 md:h-9 md:rounded-lg md:bg-canvas flex items-start md:items-center justify-center text-text-subtle">
        <span
          className="material-symbols-outlined text-[20px] mt-0.5 md:mt-0 select-none md:hidden"
          aria-hidden="true"
        >
          {mobileIconName ?? iconName}
        </span>
        <span
          className="material-symbols-outlined text-[20px] select-none hidden md:block"
          aria-hidden="true"
        >
          {iconName}
        </span>
      </div>
      <div className="flex flex-col min-w-0 md:pt-0.5">
        <span className="font-micro text-micro text-text-muted md:text-text-subtle uppercase tracking-wider">
          {label}
        </span>
        <span className="font-body text-body text-text font-semibold md:font-medium mt-0.5">
          {children}
        </span>
      </div>
    </div>
  );
}

/**
 * Kolom utama P-02: poster, pill, judul, info card, dan deskripsi Markdown
 * yang disanitasi (S-15). Dirender Server Component agar HTML sudah lengkap di ISR.
 */
export function EventDetailContent({ event }: { event: EventDetail }) {
  const categoryStyle = CATEGORY_STYLE[event.category];
  const iconName = CATEGORY_ICON[event.category];

  return (
    <article className="flex min-w-0 flex-1 flex-col gap-6 md:gap-8">
      <div className="flex flex-col gap-4 md:gap-6">
        {/* Poster 16:9 — persis design-stitch + elemen grafis kaya */}
        <div
          className={cn(
            "relative w-full overflow-hidden shadow-sm",
            "aspect-[16/9] md:aspect-video rounded-xl bg-gradient-to-br",
            categoryStyle.gradient,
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
              {/* Radial gradient light */}
              <div
                className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/30 via-transparent to-transparent pointer-events-none"
                aria-hidden="true"
              />
              {/* Decorative Geometric Vector Elements */}
              <svg
                className="absolute -right-8 -bottom-8 w-48 h-48 md:w-64 md:h-64 text-white/10 pointer-events-none"
                fill="currentColor"
                viewBox="0 0 200 200"
                aria-hidden="true"
              >
                <circle cx="100" cy="100" r="85" />
                <circle
                  cx="100"
                  cy="100"
                  r="55"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeDasharray="6,6"
                />
              </svg>
              <svg
                className="absolute -left-6 -top-6 w-36 h-36 md:w-48 md:h-48 text-white/10 pointer-events-none"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                viewBox="0 0 100 100"
                aria-hidden="true"
              >
                <circle cx="50" cy="50" r="40" />
                <circle cx="50" cy="50" r="20" strokeDasharray="4,4" />
              </svg>
              {/* Centered Glassmorphic Icon Badge */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-16 h-16 md:w-22 md:h-22 rounded-2xl md:rounded-3xl bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-lg">
                  <span
                    className="material-symbols-outlined text-[36px] md:text-[50px] select-none drop-shadow-sm"
                    aria-hidden="true"
                  >
                    {iconName}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Category, Status, & "Dengan seleksi" pills row — persis design-stitch */}
        <div className="flex flex-wrap items-center gap-2 md:gap-2.5">
          <CategoryBadge category={event.category} />
          <StatusBadge status={event.displayStatus} />
          {event.requiresSelection && <SelectionBadge />}
        </div>

        {/* Title — persis design-stitch */}
        <h1 className="font-h2 text-[24px] leading-[32px] font-bold tracking-[-0.02em] text-text md:font-h1 md:text-h1 md:font-bold md:tracking-[-0.02em]">
          {event.title}
        </h1>
      </div>

      {/* Info Card — persis design-stitch */}
      <section
        aria-label="Informasi acara"
        className="bg-surface rounded-xl shadow-sm border border-border md:border-0 p-4 md:p-5 flex flex-col gap-3.5 md:gap-4"
      >
        <InfoRow
          iconName="calendar_today"
          mobileIconName="calendar_today"
          label="Waktu"
        >
          <DateTime value={event.eventDate} mode="full" />
        </InfoRow>
        <div className="hidden md:block h-px bg-canvas w-full" />
        <InfoRow iconName="location_on" mobileIconName="location_on" label="Lokasi">
          {event.location}
        </InfoRow>
        <div className="hidden md:block h-px bg-canvas w-full" />
        <InfoRow
          iconName="corporate_fare"
          mobileIconName="apartment"
          label="Penyelenggara"
        >
          {event.organizer.name}
        </InfoRow>
      </section>

      {/* Description Section — persis design-stitch */}
      <section
        aria-labelledby="event-about-heading"
        className="flex flex-col gap-3 md:gap-4 pt-0 md:pt-2"
      >
        <h2
          id="event-about-heading"
          className="font-h3 text-[20px] font-bold text-text md:font-h2 md:text-h2 md:font-bold md:tracking-tight"
        >
          Tentang kegiatan
        </h2>
        {event.description.trim() ? (
          <div className="flex flex-col gap-3 md:gap-4 text-text-muted font-body-lg text-[16px] leading-[24px] md:text-body-lg md:leading-relaxed">
            <MarkdownContent
              source={event.description}
              className="text-text-muted"
            />
          </div>
        ) : (
          <p className="text-text-muted font-body-lg text-[16px] leading-[24px] md:text-body-lg md:leading-relaxed">
            Penyelenggara belum menuliskan deskripsi kegiatan.
          </p>
        )}
      </section>
    </article>
  );
}
