"use client";

import Image from "next/image";
import {
  BookOpen,
  Palette,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { EventCategory } from "@ruang-tumbuh/shared";
import { CATEGORY_GRADIENT_CLASS } from "@/lib/format/category";
import { cn } from "@/lib/utils";

const CATEGORY_ICON: Record<EventCategory, LucideIcon> = {
  SEMINAR: BookOpen,
  WORKSHOP: Palette,
  KEPANITIAAN: Users,
  LAINNYA: Sparkles,
};

const CATEGORY_PATTERNS: Record<EventCategory, React.ReactNode> = {
  SEMINAR: (
    <svg
      className="absolute -right-6 -bottom-6 w-32 h-32 text-white/10 pointer-events-none"
      fill="currentColor"
      viewBox="0 0 200 200"
      aria-hidden="true"
    >
      <circle cx="100" cy="100" r="80" />
      <circle
        cx="100"
        cy="100"
        r="50"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeDasharray="6,6"
      />
    </svg>
  ),
  WORKSHOP: (
    <svg
      className="absolute -right-4 -bottom-4 w-28 h-28 text-white/10 pointer-events-none"
      fill="currentColor"
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <polygon points="50 0, 100 25, 100 75, 50 100, 0 75, 0 25" />
      <circle cx="50" cy="50" r="25" fill="none" stroke="currentColor" strokeWidth="4" />
    </svg>
  ),
  KEPANITIAAN: (
    <svg
      className="absolute -right-6 -bottom-6 w-36 h-36 text-white/10 pointer-events-none"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <circle cx="30" cy="35" r="18" fill="currentColor" fillOpacity="0.2" />
      <circle cx="70" cy="35" r="18" fill="currentColor" fillOpacity="0.2" />
      <circle cx="50" cy="65" r="22" fill="currentColor" fillOpacity="0.25" />
    </svg>
  ),
  LAINNYA: (
    <svg
      className="absolute -right-4 -bottom-4 w-28 h-28 text-white/10 pointer-events-none"
      fill="currentColor"
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <path d="M50 10 L60 40 L90 50 L60 60 L50 90 L40 60 L10 50 L40 40 Z" />
    </svg>
  ),
};

export interface EventPosterProps {
  category: EventCategory;
  posterUrl: string | null;
  title: string;
  /** Poster pertama P-02 dimuat lebih awal (FRONTEND 10.1). */
  priority?: boolean;
  sizes: string;
  className?: string;
  iconClassName?: string;
}

/**
 * Poster 16:9 acara: `next/image` bila tersedia, jika tidak atau gagal muat
 * gradien kategori berunsur visual dekoratif (lingkaran geometri, radial overlay,
 * dan ikon di dalam frosted glass container) sehingga tidak pernah terlihat putih polos.
 */
export function EventPoster({
  category,
  posterUrl,
  title,
  priority,
  sizes,
  className,
  iconClassName,
}: EventPosterProps) {
  const Icon = CATEGORY_ICON[category] ?? Sparkles;
  const gradientClass =
    CATEGORY_GRADIENT_CLASS[category] ?? CATEGORY_GRADIENT_CLASS.LAINNYA;
  const pattern = CATEGORY_PATTERNS[category] ?? CATEGORY_PATTERNS.LAINNYA;

  return (
    <div
      className={cn(
        "relative aspect-video w-full overflow-hidden rounded-[var(--radius-lg)] shadow-xs",
        className,
      )}
    >
      {posterUrl ? (
        <Image
          src={posterUrl}
          alt={`Poster ${title}`}
          fill
          priority={priority}
          sizes={sizes}
          className="object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
            const container = event.currentTarget.parentElement as HTMLElement;
            const fallback = container!.querySelector(
              "[data-fallback]",
            ) as HTMLElement;
            if (fallback) fallback.style.display = "flex";
          }}
        />
      ) : null}
      <div
        data-fallback
        aria-hidden="true"
        className={cn(
          "relative flex h-full w-full items-center justify-center overflow-hidden shadow-inner",
          gradientClass,
          posterUrl ? "hidden" : "flex",
        )}
        style={{ display: posterUrl ? "none" : "flex" }}
      >
        {/* Radial highlight overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/25 via-transparent to-transparent pointer-events-none" />

        {/* Decorative SVG Geometric Patterns */}
        {pattern}

        {/* Frosted Glass Icon Badge */}
        <div className="relative z-10 flex items-center justify-center rounded-xl bg-white/15 p-2.5 backdrop-blur-xs border border-white/20 shadow-sm">
          <Icon
            className={cn("size-8 text-white drop-shadow-sm", iconClassName)}
            strokeWidth={1.85}
          />
        </div>
      </div>
    </div>
  );
}
