"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { reloadWindow } from "@/lib/pwa/reload-window";

const SERVICE_WORKER_URL = "/sw.js";
const SKIP_WAITING_MESSAGE = { type: "SKIP_WAITING" } as const;

export interface PwaRegistrarProps {
  /**
   * Registrasi hanya dilakukan pada build produksi. `next dev` memakai
   * Turbopack tanpa service worker, sehingga registrasi akan selalu gagal.
   */
  enabled: boolean;
}

/**
 * Pendaftar service worker PWA (FRONTEND 10.3). Komponen hanya dipasang pada
 * layout host publik/mahasiswa/penyelenggara; host admin tidak pernah
 * mendaftarkan service worker (S-06).
 *
 * `skipWaiting` sengaja dimatikan di service worker. Saat versi baru selesai
 * dipasang, banner `role="status"` muncul dan tombol "Muat ulang" mengirim
 * pesan `SKIP_WAITING`; halaman dimuat ulang setelah service worker baru
 * mengambil kendali.
 */
export function PwaRegistrar({ enabled }: PwaRegistrarProps) {
  const [updateReady, setUpdateReady] = useState(false);
  const waitingRef = useRef<ServiceWorker | null>(null);
  const reloadRequested = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    if (
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator) ||
      !navigator.serviceWorker
    ) {
      return;
    }

    let cancelled = false;
    const serviceWorker = navigator.serviceWorker;
    let registration: ServiceWorkerRegistration | null = null;
    const stateChangeHandlers = new Map<ServiceWorker, () => void>();

    const showUpdate = (worker: ServiceWorker) => {
      waitingRef.current = worker;
      if (!cancelled) setUpdateReady(true);
    };

    const watchInstalling = (worker: ServiceWorker | null) => {
      if (!worker || stateChangeHandlers.has(worker)) return;

      const onStateChange = () => {
        // `controller` kosong berarti instalasi pertama, bukan pembaruan.
        if (worker.state === "installed" && serviceWorker.controller) {
          showUpdate(worker);
        }
      };

      stateChangeHandlers.set(worker, onStateChange);
      worker.addEventListener("statechange", onStateChange);
    };

    const onUpdateFound = () =>
      watchInstalling(registration?.installing ?? null);
    const onControllerChange = () => {
      if (reloadRequested.current) reloadWindow();
    };

    serviceWorker.addEventListener("controllerchange", onControllerChange);

    serviceWorker
      .register(SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" })
      .then((registered) => {
        if (cancelled) return;

        registration = registered;

        // Service worker baru mungkin sudah menunggu sebelum halaman ini dibuka.
        if (registered.waiting && serviceWorker.controller) {
          showUpdate(registered.waiting);
        }

        registered.addEventListener("updatefound", onUpdateFound);
      })
      .catch(() => {
        // PWA adalah peningkatan progresif: kegagalan registrasi tidak boleh
        // mengganggu pemakaian aplikasi.
      });

    return () => {
      cancelled = true;
      serviceWorker.removeEventListener("controllerchange", onControllerChange);
      registration?.removeEventListener("updatefound", onUpdateFound);

      for (const [worker, handler] of stateChangeHandlers) {
        worker.removeEventListener("statechange", handler);
      }
    };
  }, [enabled]);

  const applyUpdate = useCallback(() => {
    const worker = waitingRef.current;

    if (!worker) {
      reloadWindow();
      return;
    }

    reloadRequested.current = true;
    worker.postMessage(SKIP_WAITING_MESSAGE);
  }, []);

  if (!updateReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-[var(--space-4)] bottom-[var(--space-4)] z-60 mx-auto flex max-w-[560px] flex-col gap-[var(--space-3)] rounded-[var(--radius-lg)] border border-border bg-surface p-[var(--space-4)] shadow-lg sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-small font-semibold text-text">
        Versi baru Ruang Tumbuh tersedia.
      </p>
      <button
        type="button"
        onClick={applyUpdate}
        className="inline-flex min-h-[var(--touch-target)] items-center justify-center rounded-[var(--radius-lg)] bg-primary px-[var(--space-4)] text-small font-bold text-on-primary transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Muat ulang
      </button>
    </div>
  );
}
