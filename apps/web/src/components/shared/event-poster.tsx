"use client";

import { useEffect, useRef, useState } from "react";
import type { EventCategory } from "@ruang-tumbuh/shared";
import {
  DEFAULT_POSTER_BY_CATEGORY,
  resolveEventPosterUrl,
} from "@/lib/format/poster";
import { cn } from "@/lib/utils";

export interface EventPosterProps {
  category: EventCategory;
  posterUrl: string | null;
  title: string;
  /** Poster pertama P-02 dimuat lebih awal (FRONTEND 10.1). */
  priority?: boolean;
  sizes?: string;
  className?: string;
  imgClassName?: string;
  iconClassName?: string;
}

/**
 * Poster 16:9 acara: selalu menampilkan gambar poster asli (baik dari hasil
 * upload/API maupun poster resmi per kategori), tanpa thumbnail gradien warna polos.
 * Menangani kegagalan muat gambar baik sebelum (SSR hydration) maupun sesudah mount.
 */
export function EventPoster({
  category,
  posterUrl,
  title,
  priority,
  className,
  imgClassName,
}: EventPosterProps) {
  const fallbackSrc =
    DEFAULT_POSTER_BY_CATEGORY[category] ?? DEFAULT_POSTER_BY_CATEGORY.LAINNYA;

  const [imgSrc, setImgSrc] = useState(() =>
    resolveEventPosterUrl(posterUrl, category),
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setImgSrc(resolveEventPosterUrl(posterUrl, category));
  }, [posterUrl, category]);

  // Tangani kasus gambar gagal dimuat sebelum React selesai hydration (mis. saat hard refresh)
  useEffect(() => {
    const img = imgRef.current;
    if (
      img &&
      img.complete &&
      img.naturalWidth === 0 &&
      imgSrc !== fallbackSrc
    ) {
      setImgSrc(fallbackSrc);
    }
  }, [imgSrc, fallbackSrc]);

  return (
    <div
      className={cn(
        "relative aspect-video w-full overflow-hidden rounded-[var(--radius-lg)] bg-canvas shadow-xs",
        className,
      )}
    >
      <img
        ref={imgRef}
        src={imgSrc}
        alt={`Poster ${title}`}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={cn(
          "absolute inset-0 h-full w-full object-cover",
          imgClassName,
        )}
        onError={() => {
          if (imgSrc !== fallbackSrc) {
            setImgSrc(fallbackSrc);
          }
        }}
      />
    </div>
  );
}
