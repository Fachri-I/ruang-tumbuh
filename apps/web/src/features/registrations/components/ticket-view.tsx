"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Ticket } from "lucide-react";
import { UuidSchema } from "@ruang-tumbuh/shared";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { DateTime } from "@/components/shared/date-time";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { useTicket } from "../hooks";
import { resolveTicketState } from "../resolve-ticket-state";
import { TicketQr } from "./ticket-qr";
import { cn } from "@/lib/utils";

interface Notice {
  tone: "success" | "warning";
  message: string;
}

function BackLink() {
  return (
    <Link
      href="/student/registrations"
      className="inline-flex items-center gap-2 font-label text-label text-text-muted hover:text-text transition-colors"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      Kembali ke Pendaftaran Saya
    </Link>
  );
}

function StatusPill({
  label,
  tone,
}: {
  label: string;
  tone: "success" | "warning" | "info";
}) {
  const toneClasses = {
    success: "bg-success-bg text-success-ink",
    warning: "bg-warning-bg text-warning-ink",
    info: "bg-info-bg text-info-ink",
  };
  const dotClasses = {
    success: "bg-success-ink",
    warning: "bg-warning-ink",
    info: "bg-info-ink",
  };
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1 rounded-full font-micro text-micro shrink-0",
        toneClasses[tone],
      )}
    >
      <span className={cn("w-1.5 h-1.5 rounded-full", dotClasses[tone])} />
      <span>{label}</span>
    </div>
  );
}

function TicketNotFound() {
  return (
    <main id="main" className="mx-auto w-full max-w-[512px] px-4 py-8">
      <div className="flex items-center justify-between mb-4 px-1">
        <BackLink />
      </div>
      <EmptyState
        icon={<Ticket aria-hidden="true" className="size-6" />}
        title="Tiket tidak ditemukan"
        description="Tiket ini tidak tersedia atau bukan milik akun Anda."
        action={
          <Link
            href="/student/registrations"
            className={buttonVariants({ variant: "secondary" })}
          >
            Kembali ke Pendaftaran Saya
          </Link>
        }
      />
    </main>
  );
}

function TicketSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-[512px] px-4 py-8"
    >
      <span className="sr-only">Memuat tiket…</span>
      <div className="rounded-2xl bg-surface shadow-md overflow-hidden">
        <div className="aspect-[16/9] w-full animate-pulse bg-gradient-to-br from-[#2563EB] to-[#1E40AF]" />
        <div className="p-6 space-y-6 bg-surface">
          <div className="bg-canvas p-4 rounded-xl animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3 rounded-lg animate-pulse bg-surface-container-low/60" />
            <div className="p-3 rounded-lg animate-pulse bg-surface-container-low/60" />
          </div>
        </div>
        <div className="relative w-full py-2 bg-surface flex items-center justify-center animate-pulse">
          <div className="w-[calc(100%-2.5rem)] h-[2px] bg-[repeating-linear-gradient(to_right,#CBD5E1_0,#CBD5E1_6px,transparent_6px,transparent_12px)]" />
        </div>
        <div className="p-6 bg-surface flex flex-col items-center animate-pulse">
          <div className="size-40 rounded-xl bg-canvas" />
          <div className="mt-4 w-48 h-8 rounded-lg bg-canvas" />
        </div>
      </div>
    </div>
  );
}

function statusPillConfig(state: ReturnType<typeof resolveTicketState>) {
  switch (state.kind) {
    case "available":
      return { label: "Pendaftaran Diterima", tone: "success" as const };
    case "pending":
      return { label: "Menunggu Seleksi", tone: "warning" as const };
    case "rejected":
      return { label: "Ditolak", tone: "info" as const };
    case "cancelled":
      return { label: "Dibatalkan", tone: "info" as const };
    case "event_cancelled":
      return { label: "Acara Dibatalkan", tone: "info" as const };
    default:
      return { label: "Belum tersedia", tone: "warning" as const };
  }
}

/**
 * P-09 (FRONTEND 5.3): e-tiket dengan QR tampilan, data peserta, waktu, lokasi,
 * dan kode tiket. Design-stitch exact match.
 *
 * Desain mengikuti:
 * - Desktop: `docs/design-stitch/mahasiswa/P-09_e-ticket/desktop/index.html`
 * - Mobile: `docs/design-stitch/mahasiswa/P-09_e-ticket/mobile-375/index.html`
 * - Belum tersedia: `docs/design-stitch/mahasiswa/P-09_e-ticket/state-belum-tersedia/index.html`
 *
 * Semua data dinamis dari API (A-17 useTicket).
 */
export function TicketView({ registrationId }: { registrationId: string }) {
  const validId = UuidSchema.safeParse(registrationId).success;
  const ticketQuery = useTicket(registrationId, validId);
  const [notice, setNotice] = useState<Notice | null>(null);

  if (!validId) return <TicketNotFound />;

  if (ticketQuery.isPending) return <TicketSkeleton />;

  if (ticketQuery.isError) {
    if (
      ticketQuery.error instanceof ApiError &&
      ticketQuery.error.status === 404
    ) {
      return <TicketNotFound />;
    }

    return (
      <main id="main" className="mx-auto w-full max-w-[512px] px-4 py-8">
        <BackLink />
        <div className="mt-8">
          <ErrorState
            error={
              ticketQuery.error instanceof ApiError
                ? ticketQuery.error
                : { message: "Gagal memuat tiket. Coba lagi." }
            }
            onRetry={() => void ticketQuery.refetch()}
          />
        </div>
      </main>
    );
  }

  const ticket = ticketQuery.data;

  if (!ticket) return <TicketNotFound />;

  const state = resolveTicketState(ticket);
  const { event } = ticket;
  const pillConfig = statusPillConfig(state);
  const isAvailable = state.kind === "available";
  const isPending = state.kind === "pending";
  const isRejected = state.kind === "rejected";
  const isCancelled = state.kind === "cancelled";
  const isEventCancelled = state.kind === "event_cancelled";
  const isUnavailable = state.kind === "unavailable";

  const ticketCode = isAvailable ? (state.ticket.ticket.code ?? "—") : "—";

  async function handleCopy() {
    if (!isAvailable || ticketCode === "—") return;

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard tidak tersedia.");
      }

      await navigator.clipboard.writeText(ticketCode);
      setNotice({ tone: "success", message: "Kode tiket disalin." });
    } catch {
      setNotice({ tone: "warning", message: `Salin manual: ${ticketCode}` });
    }
  }

  // Category gradient for poster
  const categoryGradient = {
    SEMINAR: "from-cat-seminar-from to-cat-seminar-to",
    WORKSHOP: "from-cat-workshop-from to-cat-workshop-to",
    KEPANITIAAN: "from-cat-kepanitiaan-from to-cat-kepanitiaan-to",
    LAINNYA: "from-cat-lainnya-from to-cat-lainnya-to",
  }[event.category];

  // Category badge bg for poster top-left
  const categoryBadgeBg = {
    SEMINAR: "bg-cat-seminar-bg text-cat-seminar-ink",
    WORKSHOP: "bg-cat-workshop-bg text-cat-workshop-ink",
    KEPANITIAAN: "bg-cat-kepanitiaan-bg text-cat-kepanitiaan-ink",
    LAINNYA: "bg-cat-lainnya-bg text-cat-lainnya-ink",
  }[event.category];

  // ============================================================
  // DESKTOP LAYOUT
  // ============================================================
  const desktopContent = (
    <>
      {/* Top Bar: Back Link + Status Pill */}
      <div className="w-full flex items-center justify-between mb-4 px-1">
        <BackLink />
        <StatusPill label={pillConfig.label} tone={pillConfig.tone} />
      </div>

      {/* Ticket Card */}
      <div
        className="w-full rounded-2xl bg-surface shadow-md overflow-hidden relative transition-all duration-300 hover:shadow-xl"
      >
        {/* 1. 16:9 Seminar Gradient Poster */}
        <div
          className={cn(
            "relative w-full aspect-[16/9] bg-gradient-to-br",
            categoryGradient,
            "p-6 flex flex-col justify-between overflow-hidden"
          )}
        >
          {/* Subtle Vector Graphic Elements Inside Poster */}
          <svg
            className="absolute -right-10 -bottom-10 w-64 h-64 text-surface/10 pointer-events-none"
            fill="currentColor"
            viewBox="0 0 200 200"
          >
            <circle cx="100" cy="100" r="80" />
            <circle
              cx="100"
              cy="100"
              fill="none"
              r="50"
              stroke="currentColor"
              strokeDasharray="6,6"
              strokeWidth="8"
            />
          </svg>
          <div className="flex items-center justify-between z-10">
            <span
              className={cn(
                "inline-flex items-center px-3 py-1 rounded-full bg-surface/20 backdrop-blur-md text-on-primary font-label text-label tracking-wide uppercase",
                categoryBadgeBg
              )}
            >
              {event.category.charAt(0) + event.category.slice(1).toLowerCase()}
            </span>
            <span
              className="material-symbols-outlined text-on-primary/80 text-[20px]"
            >
              confirmation_number
            </span>
          </div>
          <div className="z-10 mt-auto">
            <p className="font-micro text-micro text-on-primary/75 uppercase tracking-wider mb-1">
              Tiket Akses Masuk
            </p>
            <h2 className="font-h2 text-h2 text-on-primary leading-tight font-bold">
              {event.title}
            </h2>
          </div>
        </div>

        {/* 2. Ticket Body Details (Key-Value Attendee Info) */}
        <div className="p-6 md:p-8 space-y-6 bg-surface">
          {/* Attendee Primary Profile Block */}
          <div className="bg-canvas p-4 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-primary-soft text-primary-ink flex items-center justify-center flex-shrink-0">
                <span
                  className="material-symbols-outlined text-[22px]"
                >
                  person
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-micro text-micro text-text-subtle uppercase tracking-wider font-semibold">
                  Peserta
                </p>
                <h4 className="font-h4 text-h4 text-text font-bold truncate">
                  {ticket.student.fullName}
                </h4>
              </div>
            </div>
            <div className="text-right pl-3 flex-shrink-0">
              <p className="font-micro text-micro text-text-subtle uppercase tracking-wider font-semibold">
                NIM
              </p>
              <p className="font-body text-body text-text font-semibold">
                {ticket.student.nim?.trim() || "—"}
              </p>
            </div>
          </div>

          {/* Schedule & Location Rows */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low/60">
              <span
                className="material-symbols-outlined text-primary-container text-[20px] mt-0.5"
              >
                calendar_today
              </span>
              <div>
                <p className="font-micro text-micro text-text-subtle uppercase tracking-wider">
                  Waktu Pelaksanaan
                </p>
                <p className="font-small text-small text-text font-semibold mt-0.5 leading-snug">
                  <DateTime value={event.eventDate} mode="full" />
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low/60">
              <span
                className="material-symbols-outlined text-primary-container text-[20px] mt-0.5"
              >
                location_on
              </span>
              <div>
                <p className="font-micro text-micro text-text-subtle uppercase tracking-wider">
                  Lokasi Acara
                </p>
                <p className="font-small text-small text-text font-semibold mt-0.5 leading-snug">
                  {event.location ?? "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Dashed Tear Line with Circular Cutouts/Notches */}
        <div className="relative w-full py-2 bg-surface flex items-center justify-between">
          {/* Left Notch Cutout into canvas color */}
          <div className="w-6 h-6 -ml-3 rounded-full bg-canvas shadow-inner" />
          {/* Perforated Dashed Line */}
          <div className="w-full mx-2 border-b-2 border-dashed border-border-strong/60" />
          {/* Right Notch Cutout into canvas color */}
          <div className="w-6 h-6 -mr-3 rounded-full bg-canvas shadow-inner" />
        </div>

        {/* 4. Bottom Section: Static B&W QR Grid and Ticket Code */}
        <div className="p-6 md:p-8 bg-surface flex flex-col items-center justify-center text-center">
          {/* Static Black and White QR Grid Placeholder */}
          <div className="p-3 bg-surface rounded-xl shadow-sm border border-border inline-block">
            <TicketQr value={ticketCode} />
          </div>

          {/* Ticket Code */}
          <div className="mt-4 flex flex-col items-center">
            <p className="font-micro text-micro text-text-subtle uppercase tracking-wider mb-1">
              Kode Tiket
            </p>
            <span
              className={cn(
                "font-['ui-monospace',monospace] text-[16px] leading-[24px] font-[600] text-text tracking-[0.05em] select-all bg-canvas px-4 py-1.5 rounded-lg border border-border",
                isAvailable ? "" : "opacity-50"
              )}
            >
              {ticketCode}
            </span>
            <p className="font-micro text-micro text-text-muted mt-2 max-w-xs">
              Tunjukkan kode QR ini kepada petugas di meja registrasi
            </p>
          </div>
        </div>

        {/* Quick Footer Actions */}
        {isAvailable ? (
          <>
            {notice && (
              <div className="px-6 pb-4">
                <div
                  className={cn(
                    "rounded-lg p-3 flex items-center gap-3 flex-col",
                    notice.tone === "success"
                      ? "bg-info-bg border border-info-border text-info-ink"
                      : "bg-warning-bg border border-warning-border text-warning-ink"
                  )}
                >
                  <span
                    className={cn(
                      "material-symbols-outlined text-[20px] flex-shrink-0",
                      notice.tone === "success"
                        ? "text-info-ink"
                        : "text-warning-ink"
                    )}
                  >
                    {notice.tone === "success" ? "info" : "warning"}
                  </span>
                  <p className="font-body text-sm leading-normal">
                    {notice.message}
                  </p>
                </div>
              </div>
            )}
            <div className="w-full flex items-center justify-center gap-3 mt-6 px-6 pb-6 pt-2 print:hidden">
              <Button
              type="button"
              className="px-4 py-2.5 rounded-lg bg-surface text-text hover:bg-canvas font-h4 text-h4 transition-all shadow-sm border border-border flex items-center gap-2"
              onClick={() => window.print()}
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              <span>Unduh PDF</span>
            </Button>
            <Button
              type="button"
              className="px-4 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-hover font-h4 text-h4 transition-all shadow-sm flex items-center gap-2"
              onClick={handleCopy}
            >
              <span className="material-symbols-outlined text-[18px]">content_copy</span>
              <span>Salin Kode</span>
            </Button>
          </div>
        </>
        ) : null}

        {/* State-specific Content */}
        {isPending ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div
              className="rounded-lg p-4 bg-info-bg border border-info-border text-info-ink flex items-center gap-3"
            >
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                info
              </span>
              <p className="font-body text-sm leading-normal">
                Tiket tersedia setelah pendaftaran Anda diterima.
              </p>
            </div>
            <Link
              href="/student/registrations"
              className="w-full bg-surface border border-border-strong text-text rounded-lg min-h-[44px] px-5 font-semibold font-body text-sm hover:bg-canvas transition-colors flex items-center justify-center gap-2"
            >
              <ArrowLeft className="size-4" />
              Kembali ke pendaftaran saya
            </Link>
          </div>
        ) : isRejected ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div
              className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3"
            >
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                error
              </span>
              <p className="font-body text-sm leading-normal">
                {state.note?.trim() ||
                  "Penyelenggara tidak menyertakan catatan."}
              </p>
            </div>
            <p className="font-small text-sm text-text-muted">
              Tiket tidak berlaku.
            </p>
          </div>
        ) : isCancelled ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div
              className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3"
            >
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                error
              </span>
              <p className="font-body text-sm leading-normal">
                Pendaftaran ini telah dibatalkan. Anda dapat mendaftar lagi
                bila acara masih membuka pendaftaran.
              </p>
            </div>
          </div>
        ) : isEventCancelled ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div
              className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3"
            >
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                error
              </span>
              <p className="font-body text-sm leading-normal">
                {state.reason?.trim() ||
                  "Penyelenggara membatalkan kegiatan ini."}
              </p>
            </div>
            <p className="font-small text-sm text-text-muted">
              Tiket tidak berlaku.
            </p>
          </div>
        ) : isUnavailable ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div
              className="rounded-lg p-4 bg-warning-bg border border-warning-border text-warning-ink flex items-center gap-3"
            >
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                warning
              </span>
              <p className="font-body text-sm leading-normal">
                Tiket belum dapat ditampilkan. Hubungi penyelenggara bila
                Anda merasa ini keliru.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );

  // ============================================================
  // MOBILE LAYOUT
  // ============================================================
  const mobileContent = (
    <>
      {/* Top Navigation & Status */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <Link
          href="/student/registrations"
          className="inline-flex items-center gap-1.5 text-text-muted hover:text-text transition-colors group"
        >
          <span
            className="material-symbols-outlined text-[18px] group-hover:-translate-x-0.5 transition-transform"
          >
            arrow_back
          </span>
          <span className="font-small text-small font-semibold text-text-muted group-hover:text-text">
            Kembali ke Pendaftaran Saya
          </span>
        </Link>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-bg text-success-ink shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-success-ink animate-pulse" />
          <span className="font-micro text-micro font-semibold">
            Pendaftaran Diterima
          </span>
        </div>
      </div>

      {/* Ticket Card Container */}
      <div className="relative w-full rounded-xl bg-surface shadow-sm overflow-hidden flex flex-col">
        {/* 16:9 Gradient Header Banner */}
        <div
          className={cn(
            "relative w-full aspect-[16/9] bg-gradient-to-br",
            categoryGradient,
            "p-5 flex flex-col justify-between overflow-hidden"
          )}
        >
          {/* Decorative Backdrop Geometry */}
          <div className="absolute -right-6 -bottom-10 w-40 h-40 rounded-full bg-white/10 blur-xl pointer-events-none" />
          <div className="absolute right-4 top-4 text-white/10 pointer-events-none select-none">
            <span className="material-symbols-outlined text-[88px] leading-none">
              confirmation_number
            </span>
          </div>
          {/* Top Tag row */}
          <div className="flex items-center justify-between relative z-10">
            <span
              className="px-2.5 py-1 rounded-full bg-cat-seminar-bg text-cat-seminar-ink font-micro text-micro font-semibold uppercase tracking-wider shadow-sm"
            >
              {event.category.charAt(0) + event.category.slice(1).toUpperCase()}
            </span>
            <div className="w-8 h-8 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center text-white">
              <span className="material-symbols-outlined text-[18px]">
                verified
              </span>
            </div>
          </div>
          {/* Header Titles */}
          <div className="relative z-10 flex flex-col space-y-1">
            <span className="text-white/80 font-micro text-micro font-semibold tracking-wider uppercase">
              TIKET AKSES MASUK
            </span>
            <h2 className="text-white font-h2 text-h2 font-bold tracking-tight drop-shadow-sm leading-snug">
              {event.title}
            </h2>
          </div>
        </div>

        {/* Ticket Body: Event & Attendee Details */}
        <div className="p-5 flex flex-col space-y-4 bg-surface">
          {/* Participant Info */}
          <div className="flex flex-col bg-surface-container-low p-3.5 rounded-lg space-y-1">
            <span className="text-text-muted font-micro text-micro uppercase tracking-wider font-semibold">
              Peserta
            </span>
            <span className="text-text font-h4 text-h4 font-bold leading-tight">
              {ticket.student.fullName}
            </span>
            <span className="text-text-muted font-small text-small">
              NIM: {ticket.student.nim?.trim() || "—"}
            </span>
          </div>

          {/* Schedule & Venue Meta Grid */}
          <div className="grid grid-cols-1 gap-3 pt-1">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-cat-seminar-ink shrink-0">
                <span className="material-symbols-outlined text-[18px]">
                  calendar_today
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-text-muted font-micro text-micro uppercase tracking-wider font-semibold">
                  Waktu Pelaksanaan
                </span>
                <span className="text-text font-body text-body font-semibold truncate">
                  <DateTime value={event.eventDate} mode="full" />
                </span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-cat-seminar-ink shrink-0">
                <span className="material-symbols-outlined text-[18px]">
                  location_on
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-text-muted font-micro text-micro uppercase tracking-wider font-semibold">
                  Lokasi Acara
                </span>
                <span className="text-text font-body text-body font-semibold truncate">
                  {event.location ?? "—"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Dashed Tear Line with Circular Notches */}
        <div className="relative w-full h-6 bg-surface flex items-center justify-center">
          {/* Left Notch cutout */}
          <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-canvas shadow-inner" />
          {/* Right Notch cutout */}
          <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-canvas shadow-inner" />
          {/* Dashed Separation line */}
          <div
            className="w-[calc(100%-2.5rem)] h-[2px] bg-[repeating-linear-gradient(to_right,#CBD5E1_0,#CBD5E1_6px,transparent_6px,transparent_12px)]"
          />
        </div>

        {/* QR Validation & Code Footer */}
        <div className="p-5 pt-2 flex flex-col items-center text-center bg-surface">
          {/* QR Frame & Placeholder graphic */}
          <div className="p-3 bg-surface rounded-xl shadow-sm bg-surface-container-low flex flex-col items-center justify-center">
            <TicketQr value={ticketCode} />
          </div>

          {/* Ticket Code with Monospace Styling */}
          <div className="mt-3.5 mb-1 px-3 py-1.5 rounded-lg bg-surface-container font-mono text-[16px] font-semibold tracking-[0.05em] text-text select-all" id="ticketCode">
            {ticketCode}
          </div>
          <p className="text-text-muted font-small text-small mt-1 max-w-[260px]">
            Tunjukkan kode QR ini kepada petugas di meja registrasi
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-primary-soft text-primary-ink font-h4 text-h4 font-semibold active:scale-[0.98] transition-transform"
            onClick={() => window.print()}
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Unduh PDF</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-primary text-on-primary font-h4 text-h4 font-semibold shadow-sm hover:bg-primary-hover active:scale-[0.98] transition-all"
            onClick={handleCopy}
          >
            <span className="material-symbols-outlined text-[18px]" id="copyIcon">
              content_copy
            </span>
            <span id="copyLabel">Salin Kode</span>
          </button>
        </div>
      </div>

      {/* State-specific Content (mobile) */}
      {!isAvailable ? (
        <div className="p-5 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
          {isPending ? (
            <>
              <div
                className="rounded-lg p-4 bg-info-bg border border-info-border text-info-ink flex items-center gap-3"
              >
                <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                  info
                </span>
                <p className="font-body text-sm leading-normal">
                  Tiket tersedia setelah pendaftaran Anda diterima.
                </p>
              </div>
              <Link
                href="/student/registrations"
                className="w-full bg-surface border border-border-strong text-text rounded-lg min-h-[44px] px-5 font-semibold font-body text-sm hover:bg-canvas transition-colors flex items-center justify-center gap-2"
              >
                <ArrowLeft className="size-4" />
                Kembali ke pendaftaran saya
              </Link>
            </>
          ) : isRejected ? (
            <>
              <div
                className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3"
              >
                <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                  error
                </span>
                <p className="font-body text-sm leading-normal">
                  {state.note?.trim() ||
                    "Penyelenggara tidak menyertakan catatan."}
                </p>
              </div>
              <p className="font-small text-sm text-text-muted">
                Tiket tidak berlaku.
              </p>
            </>
          ) : isCancelled ? (
            <>
              <div
                className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3"
              >
                <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                  error
                </span>
                <p className="font-body text-sm leading-normal">
                  Pendaftaran ini telah dibatalkan. Anda dapat mendaftar lagi
                  bila acara masih membuka pendaftaran.
                </p>
              </div>
            </>
          ) : isEventCancelled ? (
            <>
              <div
                className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3"
              >
                <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                  error
                </span>
                <p className="font-body text-sm leading-normal">
                  {state.reason?.trim() ||
                    "Penyelenggara membatalkan kegiatan ini."}
                </p>
              </div>
              <p className="font-small text-sm text-text-muted">
                Tiket tidak berlaku.
              </p>
            </>
          ) : isUnavailable ? (
            <>
              <div
                className="rounded-lg p-4 bg-warning-bg border border-warning-border text-warning-ink flex items-center gap-3"
              >
                <span className="material-symbols-outlined text-[20px] flex-shrink-0">
                  warning
                </span>
                <p className="font-body text-sm leading-normal">
                  Tiket belum dapat ditampilkan. Hubungi penyelenggara bila
                  Anda merasa ini keliru.
                </p>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );

  return (
    <>
      {/* Desktop */}
      <section className="hidden lg:block">{desktopContent}</section>

      {/* Mobile */}
      <section className="lg:hidden">
        <main className="flex-1 flex flex-col relative w-full pt-16 pb-safe bg-canvas min-h-[100dvh]">
          {/* Fixed Header */}
          <header className="fixed top-0 w-full z-50 bg-surface/80 backdrop-blur-xl pt-safe shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
            <div className="h-16 px-margin flex items-center justify-between">
              <div className="flex items-center gap-space-sm">
                <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
                  <span className="text-on-primary font-h3 font-bold leading-none select-none">
                    R
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-text font-h4 font-bold tracking-tight leading-none">
                    Ruang Tumbuh
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-space-sm">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-on-primary text-[18px]">
                    person
                  </span>
                </div>
                <div className="w-8 h-8 rounded-full bg-primary-soft flex items-center justify-center select-none">
                  <span className="text-primary-ink font-micro font-bold">
                    MA
                  </span>
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 flex flex-col w-full pt-16 pb-20 px-margin bg-canvas">
            <div className="flex flex-col w-full pb-6 space-y-4">
              {mobileContent}
            </div>
          </main>

          {/* Bottom Navigation */}
          <nav className="fixed bottom-0 inset-x-0 z-50 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-1px_8px_rgba(0,0,0,0.04)]">
            <div className="h-14 px-margin grid grid-cols-3">
              <Link
                href="/student/registrations"
                className="flex flex-col items-center justify-center min-w-[72px] min-h-[44px] px-space-sm py-space-xs rounded-lg text-text-subtle transition-colors duration-150"
              >
                <span className="material-symbols-outlined text-[22px]">confirmation_number</span>
                <span className="font-micro text-micro font-semibold">
                  Pendaftaran Saya
                </span>
              </Link>
              <Link
                href="/"
                className="flex flex-col items-center justify-center min-w-[72px] min-h-[44px] px-space-sm py-space-xs rounded-lg text-text-subtle transition-colors duration-150"
              >
                <span className="material-symbols-outlined text-[22px]">explore</span>
                <span className="font-micro text-micro font-semibold">
                  Katalog
                </span>
              </Link>
              <Link
                href="/student/profile"
                className="flex flex-col items-center justify-center min-w-[72px] min-h-[44px] px-space-sm py-space-xs rounded-lg text-text-subtle transition-colors duration-150"
              >
                <span className="material-symbols-outlined text-[22px]">person</span>
                <span className="font-micro text-micro font-semibold">
                  Profil
                </span>
              </Link>
            </div>
          </nav>
        </main>
      </section>
    </>
  );
}
