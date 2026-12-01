"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogoLoadingAnimation } from "@/components/ui/logo-loading-animation";
import { useMinimumLoadingTime } from "@/hooks/use-minimum-loading-time";

export interface RouteLoadingContextType {
  startLoading: (customText?: string) => void;
  stopLoading: () => void;
  isLoading: boolean;
}

const DEFAULT_LOADING_TEXT = "Memuat Ruang Tumbuh...";

const RouteLoadingContext = createContext<RouteLoadingContextType>({
  startLoading: () => {},
  stopLoading: () => {},
  isLoading: false,
});

/** Hook untuk mengontrol overlay loading global pada explicit request atau transisi login. */
export const useRouteLoading = () => useContext(RouteLoadingContext);

export interface RouteLoadingProviderProps {
  children: ReactNode;
  /** Durasi minimum overlay tampil (ms). Default: 3600ms (1 siklus penuh). */
  minDuration?: number;
  /** Durasi animasi fade-out keluar (ms). Default: 300ms. */
  exitDuration?: number;
  /** Aktifkan splash loading saat aplikasi pertama kali dibuka / hard refresh. Default: true. */
  enableInitialSplash?: boolean;
}

/**
 * Provider level root untuk mengontrol Global Loading Logo Ruang Tumbuh
 * pada 3 kondisi spesifik:
 * 1. Initial Load / Hard Refresh (1 siklus penuh 3.6 detik + fade-out).
 * 2. Explicit Request via `startLoading()` / `stopLoading()`.
 * 3. Auth Success Transition (login berhasil -> redirect).
 *
 * Navigasi menu biasa antar halaman berlangsung instan tanpa interupsi overlay.
 */
export function RouteLoadingProvider({
  children,
  minDuration = 3600,
  exitDuration = 300,
  enableInitialSplash = true,
}: RouteLoadingProviderProps) {
  const pathname = usePathname();
  const [isInitialLoading, setIsInitialLoading] = useState(enableInitialSplash);
  const [isExplicitLoading, setIsExplicitLoading] = useState(false);
  const [loadingText, setLoadingText] = useState(DEFAULT_LOADING_TEXT);
  const mountedRef = useRef(true);
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Kondisi 1: Initial Splash hanya saat web pertama kali dibuka / refresh
  useEffect(() => {
    if (!enableInitialSplash) return;
    setIsInitialLoading(false);
  }, [enableInitialSplash]);

  // Saat transisi rute selesai (misal setelah login berhasil), matikan explicit loading
  // agar `useMinimumLoadingTime` menahannya hingga genap 1 siklus lalu fade-out
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (isExplicitLoading) {
        setIsExplicitLoading(false);
      }
    }
  }, [pathname, isExplicitLoading]);

  const startLoading = useCallback((customText?: string) => {
    if (!mountedRef.current) return;
    setLoadingText(customText ?? DEFAULT_LOADING_TEXT);
    setIsExplicitLoading(true);
  }, []);

  const stopLoading = useCallback(() => {
    if (!mountedRef.current) return;
    setIsExplicitLoading(false);
  }, []);

  const isActive = isInitialLoading || isExplicitLoading;
  const { showLoading, isExiting } = useMinimumLoadingTime(isActive, {
    minDuration,
    exitDuration,
  });

  // Reset teks setelah overlay benar-benar selesai keluar
  useEffect(() => {
    if (!showLoading) {
      setLoadingText(DEFAULT_LOADING_TEXT);
    }
  }, [showLoading]);

  return (
    <RouteLoadingContext.Provider
      value={{ startLoading, stopLoading, isLoading: showLoading }}
    >
      {children}
      {showLoading && <RouteLoadingOverlay text={loadingText} isExiting={isExiting} />}
    </RouteLoadingContext.Provider>
  );
}

export interface RouteLoadingOverlayProps {
  text?: string;
  isExiting?: boolean;
}

/**
 * Overlay visual Global Loading Logo Ruang Tumbuh dengan z-index tertinggi (`z-[9999]`).
 */
export function RouteLoadingOverlay({
  text = DEFAULT_LOADING_TEXT,
  isExiting = false,
}: RouteLoadingOverlayProps) {
  return (
    <div
      data-testid="global-route-loading-overlay"
      data-exiting={isExiting ? "true" : "false"}
      className={cn(
        "fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[rgb(248,250,252)] p-4 transition-opacity duration-300 ease-out motion-reduce:transition-none",
        isExiting ? "opacity-0 pointer-events-none" : "opacity-100"
      )}
      aria-busy={!isExiting}
    >
      <LogoLoadingAnimation
        responsiveSize
        speed="normal"
        text={text}
        showText
      />
    </div>
  );
}
