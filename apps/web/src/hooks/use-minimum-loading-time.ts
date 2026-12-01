"use client";

import { useEffect, useRef, useState } from "react";

export interface UseMinimumLoadingTimeOptions {
  /** Durasi minimum tampilan loading dalam milidetik. Default: 3600ms (1 siklus penuh). */
  minDuration?: number;
  /** Durasi transisi fade-out sebelum unmount dalam milidetik. Default: 300ms. */
  exitDuration?: number;
}

export interface UseMinimumLoadingTimeResult {
  /** Bernilai true selama loading aktif, menunggu durasi minimum, atau sedang fase fade-out. */
  showLoading: boolean;
  /** Bernilai true saat animasi berada pada fase fade-out keluar sebelum konten tampil. */
  isExiting: boolean;
}

/**
 * Custom hook untuk memastikan animasi loading tampil minimal selama 1 siklus penuh
 * agar koreografi animasi tidak terpotong/berkedip saat data dimuat sangat cepat.
 */
export function useMinimumLoadingTime(
  isLoading: boolean,
  options: UseMinimumLoadingTimeOptions = {}
): UseMinimumLoadingTimeResult {
  const { minDuration = 3600, exitDuration = 300 } = options;

  const [showLoading, setShowLoading] = useState<boolean>(isLoading);
  const [isExiting, setIsExiting] = useState<boolean>(false);

  const startTimeRef = useRef<number | null>(isLoading ? Date.now() : null);
  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const clearTimers = () => {
      if (minTimerRef.current !== null) {
        clearTimeout(minTimerRef.current);
        minTimerRef.current = null;
      }
      if (exitTimerRef.current !== null) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };

    if (isLoading) {
      clearTimers();
      startTimeRef.current = Date.now();
      setShowLoading(true);
      setIsExiting(false);
      return;
    }

    // Jika tidak pernah dalam keadaan loading, tidak perlu menunggu
    if (!showLoading && startTimeRef.current === null) {
      return;
    }

    const startTime = startTimeRef.current ?? Date.now();
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, minDuration - elapsed);

    const startExitTransition = () => {
      if (exitDuration <= 0) {
        setShowLoading(false);
        setIsExiting(false);
        startTimeRef.current = null;
        return;
      }

      setIsExiting(true);
      exitTimerRef.current = setTimeout(() => {
        setShowLoading(false);
        setIsExiting(false);
        startTimeRef.current = null;
        exitTimerRef.current = null;
      }, exitDuration);
    };

    if (remaining > 0) {
      minTimerRef.current = setTimeout(() => {
        minTimerRef.current = null;
        startExitTransition();
      }, remaining);
    } else {
      startExitTransition();
    }

    return clearTimers;
  }, [isLoading, minDuration, exitDuration, showLoading]);

  return { showLoading, isExiting };
}
