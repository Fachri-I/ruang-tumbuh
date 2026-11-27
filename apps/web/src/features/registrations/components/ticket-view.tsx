"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Copy,
  Download,
  Hash,
  MapPin,
  Ticket,
  User,
} from "lucide-react";
import { UuidSchema } from "@ruang-tumbuh/shared";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { CategoryBadge } from "@/components/shared/category-badge";
import { DateTime } from "@/components/shared/date-time";
import { EventPoster } from "@/components/shared/event-poster";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { useTicket } from "../hooks";
import { resolveTicketState } from "../resolve-ticket-state";
import { TicketQr } from "./ticket-qr";

interface Notice {
  tone: "success" | "warning";
  message: string;
}

function BackLink() {
  return (
    <Link
      href="/student/registrations"
      className="inline-flex min-h-11 items-center gap-[var(--space-2)] rounded-[var(--radius-lg)] text-body font-semibold text-primary-ink hover:underline"
    >
      <ArrowLeft aria-hidden="true" className="size-5" />
      Kembali ke Pendaftaran Saya
    </Link>
  );
}

function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof User;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-[var(--space-3)]">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-canvas text-text-subtle"
      >
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-micro font-semibold tracking-wider text-text-subtle uppercase">
          {label}
        </span>
        <span className="mt-0.5 text-body font-medium text-text">
          {children}
        </span>
      </div>
    </div>
  );
}

function TicketNotFound() {
  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <BackLink />
      <div className="mt-[var(--space-8)]">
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
      </div>
    </main>
  );
}

function TicketSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-[720px] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <span className="sr-only">Memuat tiket…</span>
      <div
        aria-hidden="true"
        className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm"
      >
        <div className="aspect-video w-full animate-pulse rounded-[var(--radius-lg)] bg-border" />
        <div className="h-6 w-2/3 animate-pulse rounded bg-border" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-border" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-border" />
        <div className="mx-auto size-[220px] animate-pulse rounded-[var(--radius-lg)] bg-border" />
      </div>
    </div>
  );
}

function ticketHeading(state: ReturnType<typeof resolveTicketState>): string {
  switch (state.kind) {
    case "available":
      return "Pendaftaran Diterima";
    case "pending":
      return "Menunggu Seleksi";
    case "rejected":
      return "Pendaftaran Ditolak";
    case "cancelled":
      return "Pendaftaran Dibatalkan";
    case "event_cancelled":
      return "Acara Dibatalkan";
    default:
      return "Tiket Tidak Tersedia";
  }
}

/**
 * P-09 (FRONTEND 5.3): tiket dengan QR tampilan, data peserta, waktu, lokasi,
 * dan kode tiket. A-17 menentukan `ticket.available`; state menunggu, ditolak,
 * dibatalkan, acara dibatalkan, dan tiket tidak ditemukan ditangani di sini.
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
      <main
        id="main"
        className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
      >
        <BackLink />
        <div className="mt-[var(--space-8)]">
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

  async function handleCopy() {
    if (state.kind !== "available") return;

    const code = state.ticket.ticket.code;

    if (!code) return;

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard tidak tersedia.");
      }

      await navigator.clipboard.writeText(code);
      setNotice({ tone: "success", message: "Kode tiket disalin." });
    } catch {
      setNotice({ tone: "warning", message: `Salin manual: ${code}` });
    }
  }

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <div className="print:hidden">
        <BackLink />
      </div>

      <header className="mt-[var(--space-4)] flex flex-col gap-[var(--space-1)]">
        <p className="text-micro font-semibold tracking-wider text-primary-ink uppercase">
          E-tiket
        </p>
        <h1 className="text-h1 font-bold tracking-tight text-text">
          {ticketHeading(state)}
        </h1>
      </header>

      <article className="mx-auto mt-[var(--space-6)] w-full max-w-[720px] overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface shadow-sm">
        <EventPoster
          category={event.category}
          posterUrl={event.posterUrl}
          title={event.title}
          sizes="(min-width: 768px) 720px, 100vw"
          className="rounded-none"
          iconClassName="size-16"
        />

        <div className="flex flex-col gap-[var(--space-5)] p-[var(--space-6)]">
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            <CategoryBadge category={event.category} />
            {state.kind === "event_cancelled" ? (
              <StatusBadge kind="event" value="CANCELLED" />
            ) : (
              <StatusBadge
                kind="registration"
                value={ticket.status}
                requiresSelection={event.requiresSelection}
              />
            )}
          </div>

          <h2 className="text-h2 font-bold tracking-tight text-text">
            {event.title}
          </h2>

          <div className="grid gap-[var(--space-4)] sm:grid-cols-2">
            <InfoRow icon={User} label="Peserta">
              {ticket.student.fullName}
            </InfoRow>
            <InfoRow icon={Hash} label="NIM">
              {ticket.student.nim?.trim() || "—"}
            </InfoRow>
            <InfoRow icon={CalendarDays} label="Waktu Pelaksanaan">
              <DateTime value={event.eventDate} mode="full" />
            </InfoRow>
            <InfoRow icon={MapPin} label="Lokasi Acara">
              {event.location}
            </InfoRow>
          </div>

          <hr className="border-dashed border-border" />

          {state.kind === "available" ? (
            <section
              aria-labelledby="ticket-code-heading"
              className="flex flex-col items-center gap-[var(--space-2)] text-center"
            >
              <h2 id="ticket-code-heading" className="sr-only">
                Kode tiket
              </h2>
              <TicketQr value={state.ticket.ticket.code ?? ""} />
              <p className="mt-[var(--space-2)] text-micro font-semibold tracking-wider text-text-subtle uppercase">
                Kode Tiket
              </p>
              <p className="font-mono text-h3 font-bold tracking-wider text-text">
                {state.ticket.ticket.code}
              </p>
              <p className="max-w-sm text-small text-text-muted">
                Tunjukkan kode QR ini kepada petugas di meja registrasi.
              </p>

              {notice ? (
                <Alert tone={notice.tone} className="w-full text-left">
                  {notice.message}
                </Alert>
              ) : null}

              <div className="mt-[var(--space-2)] flex w-full flex-col gap-[var(--space-2)] print:hidden sm:flex-row sm:justify-center">
                <Button type="button" onClick={() => window.print()}>
                  <Download aria-hidden="true" className="size-4" />
                  Unduh PDF
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleCopy()}
                >
                  <Copy aria-hidden="true" className="size-4" />
                  Salin Kode
                </Button>
              </div>
            </section>
          ) : null}

          {state.kind === "pending" ? (
            <Alert tone="info" title="Tiket belum tersedia">
              Tiket tersedia setelah pendaftaran Anda diterima.
            </Alert>
          ) : null}

          {state.kind === "rejected" ? (
            <>
              <Alert tone="danger" title="Pendaftaran tidak diterima">
                {state.note?.trim() ||
                  "Penyelenggara tidak menyertakan catatan."}
              </Alert>
              <p className="text-small text-text-muted">Tiket tidak berlaku.</p>
            </>
          ) : null}

          {state.kind === "cancelled" ? (
            <Alert tone="danger" title="Tiket tidak berlaku">
              Pendaftaran ini telah dibatalkan. Anda dapat mendaftar lagi bila
              acara masih membuka pendaftaran.
            </Alert>
          ) : null}

          {state.kind === "event_cancelled" ? (
            <>
              <Alert tone="danger" title="Acara dibatalkan">
                {state.reason?.trim() ||
                  "Penyelenggara membatalkan kegiatan ini."}
              </Alert>
              <p className="text-small text-text-muted">Tiket tidak berlaku.</p>
            </>
          ) : null}

          {state.kind === "unavailable" ? (
            <Alert tone="warning" title="Tiket tidak tersedia">
              Tiket belum dapat ditampilkan. Hubungi penyelenggara bila Anda
              merasa ini keliru.
            </Alert>
          ) : null}
        </div>
      </article>
    </main>
  );
}
