import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

/** Service worker MSW untuk pratinjau di browser saat backend belum siap. */
export const worker = setupWorker(...handlers);

const GLOBAL_KEY = "__rt_msw_start_promise__";

/**
 * Menyalakan worker MSW sekali per sesi browser agar aman terhadap
 * React StrictMode dan remount saat HMR di mode pengembangan.
 */
export function startMockWorker(): Promise<unknown> {
  const globalStore = globalThis as Record<string, unknown>;
  const existing = globalStore[GLOBAL_KEY] as Promise<unknown> | undefined;
  if (existing) return existing;

  const promise = worker
    .start({ onUnhandledFrame: "bypass" })
    .catch((error: unknown) => {
      if (error instanceof Error && error.message.includes("already enabled")) {
        return undefined;
      }
      delete globalStore[GLOBAL_KEY];
      throw error;
    });

  globalStore[GLOBAL_KEY] = promise;
  return promise;
}
