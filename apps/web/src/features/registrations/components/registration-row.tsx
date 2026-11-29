"use client";

import Link from "next/link";
import { DateTime } from "@/components/shared/date-time";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { StudentRegistration } from "@/lib/types/contracts";

export interface RegistrationRowProps {
  registration: StudentRegistration;
  /** Membuka dialog konfirmasi; mutasi dijalankan oleh daftar P-08. */
  onCancel: (registration: StudentRegistration) => void;
}

/**
 * Kartu pendaftaran P-08 Desktop (design-stitch exact match).
 * Desktop: card p-6 gap-6, font-h3 judul, font-body organisasi, material-symbols-outlined calendar_today.
 * Design: docs/design-stitch/mahasiswa/P-08_pendaftaran-saya/desktop/index.html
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

  // Status badge label for registration (design-stitch: "Menunggu", "Diterima", "Terdaftar", "Ditolak", "Dibatalkan")
  const getRegistrationStatusLabel = (
    status: string,
    requiresSelection: boolean,
  ) => {
    switch (status) {
      case "PENDING":
        return "Menunggu";
      case "REGISTERED":
        return requiresSelection ? "Diterima" : "Terdaftar";
      case "REJECTED":
        return "Ditolak";
      case "ATTENDED":
        return requiresSelection ? "Diterima" : "Terdaftar";
      case "CANCELLED":
        return "Dibatalkan";
      default:
        return status;
    }
  };

  // Custom status badge classes matching design-stitch
  const getStatusBadgeClass = (status: string, requiresSelection: boolean) => {
    switch (status) {
      case "PENDING":
        return "bg-warning-bg border border-warning-border text-warning-ink";
      case "REGISTERED":
        return requiresSelection
          ? "bg-success-bg border border-success-border text-success-ink"
          : "bg-success-bg border border-success-border text-success-ink";
      case "ATTENDED":
        return requiresSelection
          ? "bg-success-bg border border-success-border text-success-ink"
          : "bg-success-bg border border-success-border text-success-ink";
      case "REJECTED":
        return "bg-danger-bg border border-danger-border text-danger";
      case "CANCELLED":
        return "bg-cat-lainnya-bg border border-border-strong text-cat-lainnya-ink";
      default:
        return "bg-surface-container-high text-text-muted border border-border";
    }
  };

  const categoryToneMap: Record<string, string> = {
    SEMINAR: "bg-cat-seminar-bg text-cat-seminar-ink",
    WORKSHOP: "bg-cat-workshop-bg text-cat-workshop-ink",
    KEPANITIAAN: "bg-cat-kepanitiaan-bg text-cat-kepanitiaan-ink",
    LAINNYA: "bg-cat-lainnya-bg text-cat-lainnya-ink",
  };
  const categoryLabelMap: Record<string, string> = {
    SEMINAR: "Seminar",
    WORKSHOP: "Workshop",
    KEPANITIAAN: "Kepanitiaan",
    LAINNYA: "Lainnya",
  };

  const statusLabel = getRegistrationStatusLabel(
    registration.status,
    event.requiresSelection,
  );
  const statusBadgeClass = getStatusBadgeClass(
    registration.status,
    event.requiresSelection,
  );

  return (
    <article
      className={cn(
        "bg-surface border border-border rounded-2xl shadow-sm p-6 flex flex-col justify-between gap-6 transition-all hover:border-border-strong",
        eventCancelled && "opacity-60",
      )}
    >
      {/* Header Badges */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span
          className={cn(
            "inline-flex items-center font-label text-label rounded-full px-2.5 py-0.5",
            categoryToneMap[event.category],
          )}
        >
          {categoryLabelMap[event.category] ?? event.category}
        </span>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "font-label text-label rounded-full px-2.5 py-0.5",
              statusBadgeClass,
            )}
          >
            {statusLabel}
          </span>
          {event.requiresSelection && registration.status !== "CANCELLED" && (
            <span className="bg-info-bg border border-info-border text-info-ink font-label text-label rounded-full px-2.5 py-0.5">
              Dengan seleksi
            </span>
          )}
        </div>
      </div>

      {/* Title & Organizer */}
      <div className="flex flex-col gap-1">
        <h3 className="font-h3 text-h3 text-text">
          <Link
            href={`/events/${event.id}`}
            className="rounded-md hover:text-primary-ink transition-colors"
          >
            {event.title}
          </Link>
        </h3>
        <p className="font-body text-body text-text-muted">
          {event.organizer?.name ?? "Penyelenggara"}
        </p>
      </div>

      {/* Event Date & Registered Date */}
      <div className="flex flex-col gap-2 pt-2 border-t border-border">
        <div className="flex items-center gap-2 text-text-muted font-body text-body">
          <span className="material-symbols-outlined text-[18px]">
            calendar_today
          </span>
          <span>
            Acara: <DateTime value={event.eventDate} mode="full" />
          </span>
        </div>
        <p className="font-small text-small text-text-subtle">
          Didaftarkan:{" "}
          <DateTime value={registration.registrationDate} mode="date" />
        </p>
      </div>

      {/* Event Cancelled Alert */}
      {eventCancelled ? (
        <div
          className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 flex flex-col gap-1"
          role="alert"
        >
          <p className="font-semibold text-sm text-[#B91C1C]">
            Acara dibatalkan
          </p>
          <p className="text-sm text-[#B91C1C]">
            {event.cancellationReason?.trim() ||
              "Penyelenggara membatalkan kegiatan ini."}
          </p>
        </div>
      ) : null}

      {/* Rejected - Organizer Note */}
      {!eventCancelled && registration.status === "REJECTED" ? (
        <div
          className="bg-surface-container-low border border-border text-text-muted font-small text-small p-3 rounded-lg"
          role="note"
        >
          <p className="font-semibold">Catatan penyelenggara:</p>
          <p>
            {registration.decisionNote?.trim() ||
              "Penyelenggara tidak menyertakan catatan."}
          </p>
        </div>
      ) : null}

      {/* Cancelled Registration - No Reregister */}
      {!eventCancelled &&
      registration.status === "CANCELLED" &&
      !canReregister ? (
        <p className="font-small text-small text-text-subtle">
          Pendaftaran acara ini tidak dapat dilanjutkan saat ini.
        </p>
      ) : null}

      {/* Action Buttons - match design-stitch exactly */}
      {!eventCancelled && (canViewTicket || canCancel || canReregister) ? (
        <div className="flex items-center gap-3 pt-2 flex-wrap">
          {canViewTicket ? (
            <Link
              href={`/student/registrations/${registration.id}`}
              className="h-[44px] px-5 bg-primary-container text-on-primary rounded-xl font-h4 text-h4 hover:bg-primary-hover transition-colors flex items-center justify-center"
            >
              Lihat tiket
            </Link>
          ) : null}

          {canReregister ? (
            <Link
              href={`/events/${event.id}`}
              className="h-[44px] px-5 bg-surface text-text border border-border-strong rounded-xl font-h4 text-h4 hover:bg-surface-container-low transition-colors flex items-center justify-center"
            >
              Daftar lagi
            </Link>
          ) : null}

          {canCancel ? (
            <Button
              className="h-[44px] px-5 bg-surface text-danger border border-danger rounded-xl font-h4 text-h4 hover:bg-danger-bg transition-colors flex items-center justify-center"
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