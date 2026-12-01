"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LogoLoadingAnimation } from "@/components/ui/logo-loading-animation";
import { useMinimumLoadingTime } from "@/hooks/use-minimum-loading-time";

export interface LoadingStateWrapperProps {
  isLoading: boolean;
  children: ReactNode;
  text?: string;
  minHeight?: string; // default: "min-h-[300px]"
  compact?: boolean; // jika true, gunakan ukuran 80px dan siklus cepat di dalam card/section
  minDuration?: number; // override durasi minimum (ms)
  exitDuration?: number; // durasi fade-out keluar (ms), default: 300
  speed?: "normal" | "fast"; // override kecepatan animasi
  className?: string;
}

/**
 * Komponen Pembungkus State Data Fetching
 *
 * Menggunakan `useMinimumLoadingTime` untuk menjamin animasi loading
 * tampil minimal 1 siklus penuh (3.6s normal / 1.8s compact) sehingga tidak
 * terpotong tiba-tiba saat data dimuat cepat, disertai transisi fade-out halus (300ms).
 */
export function LoadingStateWrapper({
  isLoading,
  children,
  text,
  minHeight = "min-h-[300px]",
  compact = false,
  minDuration,
  exitDuration = 300,
  speed,
  className,
}: LoadingStateWrapperProps) {
  const effectiveSpeed = speed ?? (compact ? "fast" : "normal");
  const effectiveMinDuration =
    minDuration ?? (effectiveSpeed === "fast" ? 1800 : 3600);

  const { showLoading, isExiting } = useMinimumLoadingTime(isLoading, {
    minDuration: effectiveMinDuration,
    exitDuration,
  });

  if (!showLoading) {
    return <>{children}</>;
  }

  return (
    <div
      className={cn(
        "relative w-full",
        isLoading && minHeight,
        className
      )}
      aria-busy={!isExiting}
    >
      {/* Saat data sudah siap namun masih dalam sisa siklus/fade-out, render children di background */}
      {!isLoading && <div className="w-full">{children}</div>}

      {/* Overlay Loading dengan Transisi Fade-Out */}
      <div
        data-testid="loading-overlay"
        data-exiting={isExiting ? "true" : "false"}
        className={cn(
          "flex w-full items-center justify-center p-4 transition-opacity duration-300 ease-out motion-reduce:transition-none",
          !isLoading
            ? "absolute inset-0 z-10 bg-[rgb(248,250,252)]/85 backdrop-blur-[2px]"
            : minHeight,
          isExiting ? "opacity-0 pointer-events-none" : "opacity-100"
        )}
      >
        <LogoLoadingAnimation
          size={compact ? 80 : undefined}
          responsiveSize={!compact}
          speed={effectiveSpeed}
          text={text ?? (compact ? "Memuat..." : "Memuat Ruang Tumbuh...")}
          showText={true}
        />
      </div>
    </div>
  );
}
