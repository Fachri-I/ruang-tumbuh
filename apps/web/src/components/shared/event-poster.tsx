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
 * gradien kategori dengan ikon (UIUX 4). Dipakai kartu P-01 dan hero P-02.
 * Acuan visual: `docs/design-stitch/mahasiswa/P-01_katalog/desktop/screen.png`.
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
  const Icon = CATEGORY_ICON[category];
  const gradientClass = CATEGORY_GRADIENT_CLASS[category];

  return (
    <div
      className={cn(
        "relative aspect-video w-full overflow-hidden rounded-[var(--radius-lg)]",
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
            fallback.style.display = "flex";
          }}
        />
      ) : null}
      <div
        data-fallback
        aria-hidden="true"
        className={cn(
          "flex h-full w-full items-center justify-center",
          gradientClass,
          posterUrl ? "hidden" : "flex",
        )}
        style={{ display: posterUrl ? "none" : "flex" }}
      >
        <Icon
          className={cn("size-12 text-on-primary", iconClassName)}
          strokeWidth={1.75}
        />
      </div>
    </div>
  );
}
