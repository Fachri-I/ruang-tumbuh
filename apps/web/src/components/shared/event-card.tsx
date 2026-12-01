"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Clock, Heart, MapPin } from "lucide-react";
import type { EventSummary } from "@/lib/types/contracts";
import type { EventCategory } from "@ruang-tumbuh/shared";
import { remainingDaysLabel } from "@/lib/format/datetime";
import { DateTime } from "@/components/shared/date-time";
import { EventPoster } from "@/components/shared/event-poster";
import { cn } from "@/lib/utils";

const CATEGORY_BADGE: Record<EventCategory, { bg: string; text: string; label: string }> = {
  SEMINAR: { bg: "bg-[#DBEAFE]", text: "text-[#1D4ED8]", label: "Seminar" },
  WORKSHOP: { bg: "bg-[#F3E8FF]", text: "text-[#7E22CE]", label: "Workshop" },
  KEPANITIAAN: { bg: "bg-[#FFEDD5]", text: "text-[#C2410C]", label: "Kepanitiaan" },
  LAINNYA: { bg: "bg-[#E2E8F0]", text: "text-[#334155]", label: "Lainnya" },
};

// Fallback untuk kategori tidak dikenal - gunakan token LAINNYA
const FALLBACK_BADGE = { bg: "bg-[#E2E8F0]", text: "text-[#334155]", label: "Lainnya" };

/**
 * Kartu acara P-01 (design-stitch exact match + motion interaktif):
 * - Grid card dengan radius xl (16px), border #E2E8F0, shadow-sm ke shadow-md
 * - Desktop hover: translateY(-6px) + shimmer sweep pada poster
 * - Mobile tap press: active:scale-[0.98]
 * - Poster 16:9 gradient per kategori + SVG icon
 * - Tombol bookmark / favorit dengan animasi pop scale(1.2)
 * - Badge kategori dan "Kuota Penuh"
 * - Quota progress bar animasi gradual dari 0% ke persentase aktual
 * - Mendukung prefers-reduced-motion untuk aksesibilitas
 */
export function EventCard({
  event,
  index: _index = 0,
}: {
  event: EventSummary;
  index?: number;
}) {
  const category = event.category;
  const badge = CATEGORY_BADGE[category] ?? FALLBACK_BADGE;
  const percentage =
    event.maxQuota > 0
      ? Math.round((event.currentRegistered / event.maxQuota) * 100)
      : 0;
  const isFull = percentage >= 100;
  const quotaBarColor = isFull ? "bg-[#B45309]" : "bg-[#2563EB]";

  const [mounted, setMounted] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isPopping, setIsPopping] = useState(false);

  // Animasi pengisian kuota saat card pertama muncul
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setMounted(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Baca status bookmark dari localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("ruang_tumbuh_bookmarks");
      if (stored) {
        const ids: string[] = JSON.parse(stored);
        setIsBookmarked(ids.includes(event.id));
      }
    } catch {
      // Abaikan galat akses storage pada sandbox/private browser
    }
  }, [event.id]);

  function handleBookmarkToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    setIsPopping(true);
    setTimeout(() => setIsPopping(false), 250);

    const nextState = !isBookmarked;
    setIsBookmarked(nextState);

    try {
      const stored = localStorage.getItem("ruang_tumbuh_bookmarks");
      let ids: string[] = stored ? JSON.parse(stored) : [];
      if (nextState) {
        if (!ids.includes(event.id)) ids.push(event.id);
      } else {
        ids = ids.filter((id) => id !== event.id);
      }
      localStorage.setItem("ruang_tumbuh_bookmarks", JSON.stringify(ids));
    } catch {
      // Abaikan galat storage
    }
  }

  const remaining =
    event.displayStatus === "OPEN"
      ? remainingDaysLabel(event.registrationDeadline)
      : null;

  return (
    <Link
      href={`/events/${event.id}`}
      className={cn(
        "group bg-white border border-[#E2E8F0] rounded-2xl shadow-sm hover:shadow-md",
        "transition-all duration-300 hover:-translate-y-1.5 cursor-pointer",
        "active:scale-[0.98]",
        "motion-reduce:transform-none motion-reduce:transition-none",
        "p-4 flex flex-col justify-between relative h-full"
      )}
    >
      <div>
        {/* 16:9 REAL EVENT POSTER + BOOKMARK BUTTON */}
        <div className="relative mb-4 aspect-video w-full overflow-hidden rounded-xl bg-canvas shadow-inner group-hover:scale-105 transition-transform duration-500 ease-out motion-reduce:transform-none">
          <EventPoster
            category={category}
            posterUrl={event.posterUrl}
            title={event.title}
            className="h-full w-full rounded-none shadow-none"
          />

          {/* Bookmark Button */}
          <button
            type="button"
            aria-label={isBookmarked ? "Hapus dari favorit" : "Simpan ke favorit"}
            aria-pressed={isBookmarked}
            onClick={handleBookmarkToggle}
            className={cn(
              "absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shadow-xs",
              "transition-transform active:scale-75 duration-150",
              isBookmarked
                ? "bg-white text-[#EF4444] shadow-sm"
                : "bg-black/25 text-white/90 hover:bg-black/40 hover:text-white",
              isPopping && "scale-125",
              "motion-reduce:transform-none"
            )}
          >
            <Heart
              className={cn(
                "w-4 h-4 transition-colors",
                isBookmarked ? "fill-[#EF4444] text-[#EF4444]" : "text-white"
              )}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* BADGES */}
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-semibold",
              badge.bg,
              badge.text
            )}
          >
            {badge.label}
          </span>
          {isFull && (
            <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
              Kuota Penuh
            </span>
          )}
        </div>

        {/* TITLE */}
        <h3 className="text-base font-semibold text-[#0F172A] mt-2 mb-1 line-clamp-1 group-hover:text-[#1D4ED8] transition-colors">
          {event.title}
        </h3>

        {/* ORGANIZER NAME */}
        <p className="text-xs md:text-sm text-[#475569] mb-3 font-normal">
          {event.organizer.name}
        </p>

        {/* METADATA DETAILS */}
        <div className="flex flex-col gap-2 pt-3 border-t border-[#E2E8F0]">
          <div className="flex items-center gap-2 text-[#475569] text-xs md:text-sm">
            <CalendarDays
              aria-hidden="true"
              className="w-4 h-4 shrink-0 text-[#64748B]"
            />
            <DateTime value={event.eventDate} mode="full" className="truncate" />
          </div>
          <div className="flex items-center gap-2 text-[#475569] text-xs md:text-sm">
            <MapPin
              aria-hidden="true"
              className="w-4 h-4 shrink-0 text-[#64748B]"
            />
            <span className="truncate">{event.location}</span>
          </div>
          {remaining ? (
            <div className="flex items-center gap-2 text-[#475569] text-xs md:text-sm">
              <Clock
                aria-hidden="true"
                className="w-4 h-4 shrink-0 text-[#64748B]"
              />
              <span className="truncate">{remaining}</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* QUOTA PROGRESS METER */}
      <div className="pt-4">
        <div
          role="progressbar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Kuota terisi ${percentage}%`}
          className="h-[6px] w-full bg-[#E2E8F0] rounded-full overflow-hidden"
        >
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500 ease-out motion-reduce:transition-none",
              quotaBarColor
            )}
            style={{ width: mounted ? `${percentage}%` : "0%" }}
          />
        </div>
        <div className="flex justify-between items-center mt-2">
          <span
            className={cn(
              "text-xs font-medium",
              isFull ? "text-[#B45309]" : "text-[#475569]"
            )}
          >
            {event.currentRegistered} / {event.maxQuota} terisi
          </span>
          <span
            className={cn(
              "text-xs font-semibold",
              isFull ? "text-[#B45309]" : "text-[#64748B]"
            )}
          >
            {percentage}%
          </span>
        </div>
      </div>
    </Link>
  );
}
