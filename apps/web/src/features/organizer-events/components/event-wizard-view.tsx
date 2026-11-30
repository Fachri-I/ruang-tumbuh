"use client";

import Link from "next/link";
import { ErrorState } from "@/components/feedback/error-state";
import { ApiError } from "@/lib/api/errors";
import type { WizardStep } from "../field-step-map";
import { useOrgEvent } from "../hooks";
import { EventWizard } from "./event-wizard";

function WizardSkeleton() {
  return (
    <main className="min-h-screen bg-surface-container-lowest flex flex-col">
      <div className="flex-1 flex items-center justify-center px-[var(--gutter)] py-[var(--space-8)]">
        <div
          role="status"
          aria-live="polite"
          className="w-full max-w-3xl"
        >
          <span className="sr-only">Memuat data acara…</span>
          <div
            aria-hidden="true"
            className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
          >
            <div className="h-7 w-56 animate-pulse rounded bg-border" />
            <div className="h-4 w-full animate-pulse rounded bg-border" />
            <div className="h-11 w-full animate-pulse rounded-[var(--radius-lg)] bg-border" />
            <div className="h-11 w-2/3 animate-pulse rounded-[var(--radius-lg)] bg-border" />
            <div className="h-32 w-full animate-pulse rounded-[var(--radius-lg)] bg-border" />
          </div>
        </div>
      </div>
    </main>
  );
}

export interface EventWizardViewProps {
  /** Tanpa `eventId`, wizard membuat draf baru lewat A-25. */
  eventId?: string;
  initialStep?: WizardStep;
}

/**
 * P-13 (FRONTEND 3.1): memuat A-26 untuk mode edit lalu merender wizard.
 * `EventWizard` di-`key` dengan id agar state form tidak tertinggal bila
 * pengguna berpindah acara.
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-13_buat-acara/
 * Container max-widths: Step 1 = max-w-3xl, Steps 2-3 = max-w-[860px], Step 4 = max-w-5xl
 */
export function EventWizardView({
  eventId,
  initialStep,
}: EventWizardViewProps) {
  const eventQuery = useOrgEvent(eventId);

  if (!eventId) return <EventWizard initialStep={initialStep} />;

  if (eventQuery.isPending) return <WizardSkeleton />;

  if (eventQuery.isError) {
    const notFound =
      eventQuery.error instanceof ApiError && eventQuery.error.status === 404;

    return (
      <main className="min-h-screen bg-surface-container-lowest flex flex-col">
        <div className="flex-1 flex items-center justify-center px-[var(--gutter)] py-[var(--space-8)]">
          <ErrorState
            error={{
              message: notFound
                ? "Acara tidak ditemukan atau bukan milik organisasi Anda."
                : eventQuery.error instanceof ApiError
                ? eventQuery.error.message
                : "Gagal memuat data acara. Coba lagi.",
              requestId:
                eventQuery.error instanceof ApiError
                  ? eventQuery.error.requestId
                  : undefined,
            }}
            onRetry={notFound ? undefined : () => void eventQuery.refetch()}
          />
          <p className="mt-[var(--space-4)] text-center text-small">
            <Link
              href="/organizer/events"
              className="font-semibold text-primary-ink hover:underline"
            >
              Kembali ke daftar acara
            </Link>
          </p>
        </div>
      </main>
    );
  }

  return (
    <EventWizard
      key={eventQuery.data.id}
      event={eventQuery.data}
      initialStep={initialStep}
    />
  );
}