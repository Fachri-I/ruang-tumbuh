import Link from "next/link";
import { CalendarDays, Clock, MapPin } from "lucide-react";
import type { EventSummary } from "@/lib/types/contracts";
import type { EventCategory } from "@ruang-tumbuh/shared";
import { remainingDaysLabel } from "@/lib/format/datetime";

const CATEGORY_GRADIENT: Record<EventCategory, string> = {
  SEMINAR: "bg-gradient-to-br from-[#2563EB] to-[#1E40AF]",
  WORKSHOP: "bg-gradient-to-br from-[#9333EA] to-[#6B21A8]",
  KEPANITIAAN: "bg-gradient-to-br from-[#C2410C] to-[#9A3412]",
  LAINNYA: "bg-gradient-to-br from-[#475569] to-[#1E293B]",
};

const CATEGORY_BADGE: Record<EventCategory, { bg: string; text: string; label: string }> = {
  SEMINAR: { bg: "bg-[#DBEAFE]", text: "text-[#1D4ED8]", label: "Seminar" },
  WORKSHOP: { bg: "bg-[#F3E8FF]", text: "text-[#7E22CE]", label: "Workshop" },
  KEPANITIAAN: { bg: "bg-[#FFEDD5]", text: "text-[#C2410C]", label: "Kepanitiaan" },
  LAINNYA: { bg: "bg-[#E2E8F0]", text: "text-[#334155]", label: "Lainnya" },
};

const QUOTA_BAR_COLOR: Record<EventCategory, string> = {
  SEMINAR: "bg-[#2563EB]",
  WORKSHOP: "bg-[#9333EA]",
  KEPANITIAAN: "bg-[#C2410C]",
  LAINNYA: "bg-[#475569]",
};

/**
 * Kartu acara P-01 (design-stitch exact match):
 * - Poster 16:9 gradient kategori + ikon SVG putih di tengah (persis design-stitch)
 * - Badge kategori (pill) dengan warna eksplisit
 * - Badge "Kuota Penuh" bila 100% dengan warna warning eksplisit
 * - Judul + nama penyelenggara
 * - Metadata: tanggal (CalendarDays), lokasi (MapPin), sisa hari (Clock)
 * - Quota meter 6px tinggi di bagian bawah dengan warna kategori eksplisit
 */
export function EventCard({ event }: { event: EventSummary }) {
  const category = event.category;
  const gradientClass = CATEGORY_GRADIENT[category];
  const badge = CATEGORY_BADGE[category] ?? { bg: "bg-[#E2E8F0]", text: "text-[#334155]", label: "Lainnya" };
  const quotaBarColor = QUOTA_BAR_COLOR[category];
  const percentage = event.maxQuota > 0
    ? Math.round((event.currentRegistered / event.maxQuota) * 100)
    : 0;
  const isFull = percentage >= 100;

  const remaining =
    event.displayStatus === "OPEN"
      ? remainingDaysLabel(event.registrationDeadline)
      : null;

  // SVG Icons persis dari design-stitch
  const categoryIcons: Record<EventCategory, React.ReactNode> = {
    SEMINAR: (
      <svg className="w-12 h-12 text-white/95 group-hover:scale-105 transition-transform duration-200 drop-shadow-sm" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    WORKSHOP: (
      <svg className="w-12 h-12 text-white/95 group-hover:scale-105 transition-transform duration-200 drop-shadow-sm" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9.53 16.122a3 3 0 00-5.78 1.128 2.25 2.25 0 01-2.4 2.245 4.5 4.5 0 008.4-2.245c0-.399-.078-.78-.22-1.128zm0 0a15.998 15.998 0 003.388-1.62m-5.043-.025a15.994 15.994 0 011.622-3.395m3.42 3.42a15.995 15.995 0 004.764-4.648l3.876-5.814a1.151 1.151 0 00-1.597-1.597L14.146 6.32a15.996 15.996 0 00-4.649 4.763m3.42 3.42a6.776 6.776 0 00-3.42-3.42" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    KEPANITIAAN: (
      <svg className="w-12 h-12 text-white/95 group-hover:scale-105 transition-transform duration-200 drop-shadow-sm" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    LAINNYA: (
      <svg className="w-12 h-12 text-white/95 group-hover:scale-105 transition-transform duration-200 drop-shadow-sm" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  };

  return (
    <Link
      href={`/events/${event.id}`}
      className="group bg-surface border border-border rounded-xl shadow-sm hover:shadow-md transition-shadow duration-150 p-4 flex flex-col justify-between cursor-pointer"
    >
      <div>
        {/* 16:9 GRADIENT POSTER WITH ICON - persis design-stitch */}
        <div className={`aspect-video w-full rounded-lg overflow-hidden relative mb-4 ${gradientClass} flex items-center justify-center shadow-inner`}>
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/20 via-transparent to-transparent pointer-events-none" />
          {categoryIcons[category]}
        </div>

        {/* BADGES - warna eksplisit persis design-stitch */}
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.bg} ${badge.text}`}>
            {badge.label}
          </span>
          {isFull && (
            <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
              Kuota Penuh
            </span>
          )}
        </div>

        {/* TITLE */}
        <h3 className="text-base font-semibold text-text mt-2 mb-1 line-clamp-1 group-hover:text-primary-ink transition-colors">
          {event.title}
        </h3>

        {/* ORGANIZER NAME */}
        <p className="text-xs md:text-sm text-text-muted mb-3 font-normal">
          {event.organizer.name}
        </p>

        {/* METADATA DETAILS */}
        <div className="flex flex-col gap-2 pt-3 border-t border-border">
          <div className="flex items-center gap-2 text-text-muted text-xs md:text-sm">
            <CalendarDays aria-hidden="true" className="w-4 h-4 shrink-0 text-text-subtle" />
            <span className="truncate">
              {new Date(event.eventDate).toLocaleDateString("id-ID", {
                weekday: "long",
                day: "numeric",
                month: "short",
                year: "numeric",
              })},{" "}
              {new Date(event.eventDate).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })} WIB
            </span>
          </div>
          <div className="flex items-center gap-2 text-text-muted text-xs md:text-sm">
            <MapPin aria-hidden="true" className="w-4 h-4 shrink-0 text-text-subtle" />
            <span className="truncate">{event.location}</span>
          </div>
          {remaining ? (
            <div className="flex items-center gap-2 text-text-muted text-xs md:text-sm">
              <Clock aria-hidden="true" className="w-4 h-4 shrink-0 text-text-subtle" />
              <span className="truncate">{remaining}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* QUOTA PROGRESS METER - warna eksplisit persis design-stitch */}
      <div className="pt-4">
        <div className="h-[6px] w-full bg-[#E2E8F0] rounded-full overflow-hidden">
          <div
            className={`h-full ${quotaBarColor} rounded-full transition-all duration-300`}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <div className="flex justify-between items-center mt-2">
          <span className={`text-xs font-medium ${isFull ? "text-[#B45309]" : "text-text-muted"}`}>
            {event.currentRegistered} / {event.maxQuota} terisi
          </span>
          <span className={`text-xs font-semibold ${isFull ? "text-[#B45309]" : "text-text-subtle"}`}>
            {percentage}%
          </span>
        </div>
      </div>
    </Link>
  );
}