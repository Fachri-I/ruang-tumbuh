"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Copy,
  Download,
  Ticket,
  User,
} from "lucide-react";
import { UuidSchema } from "@ruang-tumbuh/shared";
import { Alert } from "@/components/feedback/alert";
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
    <div className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full font-micro text-micro shrink-0", toneClasses[tone])}>
      <span className={cn("w-1.5 h-1.5 rounded-full", dotClasses[tone])} />
      <span>{label}</span>
    </div>
  );
}

function TicketNotFound() {
  return (
    <main id="main" className="mx-auto w-full max-w-[512px] px-4 py-8">
      <div className="flex items-center justify-between mb-4">
        <BackLink />
      </div>
      <EmptyState
        icon={<Ticket aria-hidden="true" className="size-6" />}
        title="Tiket tidak ditemukan"
        description="Tiket ini tidak tersedia atau bukan milik akun Anda."
        action={
          <Link href="/student/registrations" className={buttonVariants({ variant: "secondary" })}>
            Kembali ke Pendaftaran Saya
          </Link>
        }
      />
    </main>
  );
}

function TicketSkeleton() {
  return (
    <div role="status" aria-live="polite" className="mx-auto w-full max-w-[512px] px-4 py-8">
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

  return (
    <main id="main" className="mx-auto w-full max-w-[512px] px-4 py-8">
      {/* Top Bar: Back Link + Status Pill */}
      <div className="flex items-center justify-between mb-4">
        <BackLink />
        <StatusPill label={pillConfig.label} tone={pillConfig.tone} />
      </div>

      {/* Ticket Card */}
      <div className="rounded-2xl bg-surface shadow-md overflow-hidden relative transition-all duration-300 hover:shadow-xl">
        {/* 1. Poster Section - 16:9 Gradient */}
        <div className={cn("relative w-full aspect-[16/9] p-6 flex flex-col justify-between overflow-hidden", categoryGradient)}>
          {/* Decorative SVG Circles */}
          <svg className="absolute -right-10 -bottom-10 w-64 h-64 text-surface/10 pointer-events-none" fill="currentColor" viewBox="0 0 200 200">
            <circle cx="100" cy="100" r="80" />
            <circle cx="100" cy="100" fill="none" r="50" stroke="currentColor" strokeDasharray="6,6" strokeWidth="8" />
          </svg>

          {/* Top Row: Category Badge + Confirmation Icon */}
          <div className="flex items-center justify-between z-10">
            <span className={cn("inline-flex items-center px-3 py-1 rounded-full bg-surface/20 backdrop-blur-md text-on-primary font-label text-label tracking-wide uppercase", categoryBadgeBg)}>
              {event.category.charAt(0) + event.category.slice(1).toLowerCase()}
            </span>
            <span className="material-symbols-outlined text-on-primary/80 text-[20px]">confirmation_number</span>
          </div>

          {/* Bottom: Ticket Label + Event Title */}
          <div className="z-10 mt-auto">
            <p className="font-micro text-micro text-on-primary/75 uppercase tracking-wider mb-1">Tiket Akses Masuk</p>
            <h2 className="font-bold text-2xl leading-tight text-on-primary">{event.title}</h2>
          </div>
        </div>

        {/* 2. Ticket Body Details */}
        <div className="p-6 md:p-8 space-y-6 bg-surface">
          {/* Attendee Primary Profile Block */}
          <div className="bg-canvas p-4 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-primary-soft text-primary-ink flex items-center justify-center flex-shrink-0">
                <User aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <p className="font-micro text-micro text-text-subtle uppercase tracking-wider font-semibold">Peserta</p>
                <h4 className="font-bold text-lg text-text truncate">{ticket.student.fullName}</h4>
              </div>
            </div>
            <div className="text-right pl-3 flex-shrink-0">
              <p className="font-micro text-micro text-text-subtle uppercase tracking-wider font-semibold">NIM</p>
              <p className="font-body text-sm text-text font-semibold">{ticket.student.nim?.trim() || "—"}</p>
            </div>
          </div>

          {/* Schedule & Location Rows */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low/60">
              <span className="material-symbols-outlined text-primary-container text-[20px] mt-0.5">calendar_today</span>
              <div>
                <p className="font-micro text-micro text-text-subtle uppercase tracking-wider">Waktu Pelaksanaan</p>
                <p className="font-small text-sm text-text font-semibold mt-0.5 leading-snug">
                  <DateTime value={event.eventDate} mode="full" />
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low/60">
              <span className="material-symbols-outlined text-primary-container text-[20px] mt-0.5">location_on</span>
              <div>
                <p className="font-micro text-micro text-text-subtle uppercase tracking-wider">Lokasi Acara</p>
                <p className="font-small text-sm text-text font-semibold mt-0.5 leading-snug">
                  {event.location ?? "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Dashed Tear Line with Circular Cutouts */}
        <div className="relative w-full py-2 bg-surface flex items-center justify-center">
          <div className="w-6 h-6 -ml-3 rounded-full bg-canvas shadow-inner" />
          <div className="w-full mx-2 border-b-2 border-dashed border-border-strong/60" />
          <div className="w-6 h-6 -mr-3 rounded-full bg-canvas shadow-inner" />
        </div>

        {/* 4. Bottom Section: QR + Ticket Code */}
        <div className="p-6 md:p-8 bg-surface flex flex-col items-center justify-center text-center">
          {/* QR Code */}
          <div className="p-3 bg-surface rounded-xl shadow-sm border border-border inline-block">
            <TicketQr value={ticketCode} />
          </div>

          {/* Ticket Code */}
          <div className="mt-4 flex flex-col items-center">
            <p className="font-micro text-micro text-text-subtle uppercase tracking-wider mb-1">Kode Tiket</p>
            <span className={cn(
              "font-mono text-[16px] leading-[24px] font-semibold tracking-[0.05em] text-text select-all rounded-lg border px-4 py-1.5",
              isAvailable ? "bg-canvas border-border" : "bg-canvas border-border opacity-50"
            )}>
              {ticketCode}
            </span>
            <p className="font-micro text-micro text-text-muted mt-2 max-w-xs">
              Tunjukkan kode QR ini kepada petugas di meja registrasi
            </p>
          </div>
        </div>

        {/* 5. Footer Actions / State-specific Content */}
        {isAvailable ? (
          <>
            {notice && (
              <div className="px-6 pb-4">
                <Alert tone={notice.tone} className="w-full">{notice.message}</Alert>
              </div>
            )}
            <div className="w-full flex items-center justify-center gap-3 px-6 pb-6 pt-2 print:hidden">
              <Button
                type="button"
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-surface text-text hover:bg-canvas font-semibold text-sm transition-all shadow-sm border border-border"
                onClick={() => window.print()}
              >
                <Download aria-hidden="true" className="size-4" />
                Unduh PDF
              </Button>
              <Button
                type="button"
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-semibold text-sm transition-all shadow-sm"
                onClick={handleCopy}
              >
                <Copy aria-hidden="true" className="size-4" />
                Salin Kode
              </Button>
            </div>
          </>
        ) : isPending ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div className="rounded-lg p-4 bg-info-bg border border-info-border text-info-ink flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">info</span>
              <p className="font-body text-sm leading-normal">Tiket tersedia setelah pendaftaran Anda diterima.</p>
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
            <div className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">error</span>
              <p className="font-body text-sm leading-normal">
                {state.note?.trim() || "Penyelenggara tidak menyertakan catatan."}
              </p>
            </div>
            <p className="font-small text-sm text-text-muted">Tiket tidak berlaku.</p>
          </div>
        ) : isCancelled ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">error</span>
              <p className="font-body text-sm leading-normal">
                Pendaftaran ini telah dibatalkan. Anda dapat mendaftar lagi bila acara masih membuka pendaftaran.
              </p>
            </div>
          </div>
        ) : isEventCancelled ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div className="rounded-lg p-4 bg-danger-bg border border-danger-border text-danger flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">error</span>
              <p className="font-body text-sm leading-normal">
                {state.reason?.trim() || "Penyelenggara membatalkan kegiatan ini."}
              </p>
            </div>
            <p className="font-small text-sm text-text-muted">Tiket tidak berlaku.</p>
          </div>
        ) : isUnavailable ? (
          <div className="p-6 md:p-8 bg-surface border-t border-border flex flex-col gap-4">
            <div className="rounded-lg p-4 bg-warning-bg border border-warning-border text-warning-ink flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] flex-shrink-0">warning</span>
              <p className="font-body text-sm leading-normal">
                Tiket belum dapat ditampilkan. Hubungi penyelenggara bila Anda merasa ini keliru.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}