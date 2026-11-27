"use client";

import Link from "next/link";
import { CalendarDays, Clock } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { CategoryBadge } from "@/components/shared/category-badge";
import { DateTime } from "@/components/shared/date-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { StudentRegistration } from "@/lib/types/contracts";

export interface RegistrationRowProps {
  registration: StudentRegistration;
  /** Membuka dialog konfirmasi; mutasi dijalankan oleh daftar P-08. */
  onCancel: (registration: StudentRegistration) => void;
}

/**
 * Kartu pendaftaran P-08 (FRONTEND 5.3 `RegistrationRow`). Aksi mengikuti
 * status dan keadaan acara: Lihat tiket, Batalkan, atau Daftar lagi. Ditolak
 * hanya menampilkan catatan penyelenggara (UIUX P-08).
 */
export function RegistrationRow({
  registration,
  onCancel,
}: RegistrationRowProps) {
  const { event } = registration;
  const eventCancelled =
    event.status === "CANCELLED" || event.displayStatus === "CANCELLED";
  const registered =
    registration.status === "REGISTERED" || registration.status === "ATTENDED";
  const canViewTicket = !eventCancelled && registered;
  const canCancel =
    !eventCancelled &&
    (registration.status === "PENDING" ||
      registration.status === "REGISTERED") &&
    event.displayStatus !== "ENDED";
  const canReregister =
    !eventCancelled &&
    registration.status === "CANCELLED" &&
    event.displayStatus === "OPEN";

  return (
    <article className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm">
      <div className="flex flex-wrap items-center gap-[var(--space-2)]">
        <CategoryBadge category={event.category} />
        {eventCancelled ? (
          <StatusBadge kind="event" value="CANCELLED" />
        ) : (
          <StatusBadge
            kind="registration"
            value={registration.status}
            requiresSelection={event.requiresSelection}
          />
        )}
      </div>

      <div className="flex flex-col gap-[var(--space-1)]">
        <h2 className="text-h3 font-bold tracking-tight text-text">
          <Link
            href={`/events/${event.id}`}
            className="rounded-[var(--radius-sm)] hover:text-primary-ink hover:underline"
          >
            {event.title}
          </Link>
        </h2>
        <p className="text-small text-text-muted">{event.organizer.name}</p>
      </div>

      <div className="flex flex-col gap-[var(--space-2)] text-small text-text-muted">
        <p className="flex items-start gap-[var(--space-2)]">
          <CalendarDays
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-text-subtle"
          />
          <span>
            Acara: <DateTime value={event.eventDate} mode="full" />
          </span>
        </p>
        <p className="flex items-start gap-[var(--space-2)]">
          <Clock
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-text-subtle"
          />
          <span>
            Didaftarkan:{" "}
            <DateTime value={registration.registrationDate} mode="date" />
          </span>
        </p>
      </div>

      {eventCancelled ? (
        <Alert tone="danger" title="Acara dibatalkan">
          {event.cancellationReason?.trim() ||
            "Penyelenggara membatalkan kegiatan ini."}
        </Alert>
      ) : null}

      {!eventCancelled && registration.status === "REJECTED" ? (
        <Alert tone="danger" title="Catatan penyelenggara">
          {registration.decisionNote?.trim() ||
            "Penyelenggara tidak menyertakan catatan."}
        </Alert>
      ) : null}

      {!eventCancelled &&
      registration.status === "CANCELLED" &&
      !canReregister ? (
        <p className="text-small text-text-muted">
          Pendaftaran acara ini tidak dapat dilanjutkan saat ini.
        </p>
      ) : null}

      {canViewTicket || canCancel || canReregister ? (
        <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:justify-end">
          {canViewTicket ? (
            <Link
              href={`/student/registrations/${registration.id}`}
              className={buttonVariants({ size: "sm" })}
            >
              Lihat tiket
            </Link>
          ) : null}

          {canReregister ? (
            <Link
              href={`/events/${event.id}`}
              className={buttonVariants({ size: "sm" })}
            >
              Daftar lagi
            </Link>
          ) : null}

          {canCancel ? (
            <Button
              variant="danger-outline"
              size="sm"
              onClick={() => onCancel(registration)}
            >
              Batalkan
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
