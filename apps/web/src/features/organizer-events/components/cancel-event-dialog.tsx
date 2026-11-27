"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useId, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { CancelEventRequestSchema } from "@ruang-tumbuh/shared";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import type {
  CancelEventResult,
  OrganizerEventListItem,
} from "@/lib/types/contracts";
import { useCancelEvent } from "../hooks";

export interface CancelEventDialogProps {
  /** Acara yang akan dibatalkan; `null` menutup dialog. */
  event: OrganizerEventListItem | null;
  onClose: () => void;
  onCancelled: (result: CancelEventResult) => void;
}

const REASON_MAX = 1000;

/**
 * Dialog pembatalan acara P-12 (A-29). Alasan wajib 1–1.000 karakter setelah
 * trim; galat `422 NOTES_REQUIRED` dan `409 EVENT_NOT_EDITABLE` tampil di
 * dalam dialog agar pengguna dapat memperbaiki tanpa kehilangan konteks.
 */
export function CancelEventDialog({
  event,
  onClose,
  onCancelled,
}: CancelEventDialogProps) {
  const cancel = useCancelEvent();
  const reasonId = useId();
  const errorId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setReason("");
    setError(null);
    setFormError(null);
  }, [event?.id]);

  async function handleSubmit() {
    if (!event) return;

    const parsed = CancelEventRequestSchema.safeParse({ reason });

    if (!parsed.success) {
      const message =
        parsed.error.issues[0]?.message ?? "Alasan pembatalan wajib diisi";

      setError(message.endsWith(".") ? message : `${message}.`);
      textareaRef.current?.focus();
      return;
    }

    setError(null);
    setFormError(null);

    try {
      const result = await cancel.mutateAsync({
        eventId: event.id,
        input: parsed.data,
      });

      onCancelled(result);
      onClose();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const reasonDetail = caught.details.find(
          (detail) => detail.field === "reason",
        );

        if (reasonDetail) {
          setError(reasonDetail.message);
        } else {
          setFormError(caught.message);
        }
      } else {
        setFormError("Gagal membatalkan acara. Coba lagi.");
      }
    }
  }

  const loading = cancel.isPending;

  return (
    <Dialog.Root
      open={event !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !loading) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40" />
        <Dialog.Content
          aria-modal="true"
          onEscapeKeyDown={(domEvent) => {
            if (loading) domEvent.preventDefault();
          }}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2*var(--space-4))] max-w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-lg focus:outline-none"
        >
          <Dialog.Title className="text-h3 font-bold text-text">
            Batalkan acara?
          </Dialog.Title>
          <Dialog.Description className="mt-[var(--space-2)] text-body text-text-muted">
            Semua pendaftar akan diberi tahu. Aksi ini tidak dapat dibatalkan.
          </Dialog.Description>

          {event ? (
            <p className="mt-[var(--space-3)] rounded-[var(--radius-lg)] bg-canvas px-[var(--space-3)] py-[var(--space-2)] text-small font-medium text-text">
              {event.title}
            </p>
          ) : null}

          <div className="mt-[var(--space-4)] flex flex-col gap-[var(--space-2)]">
            <label
              htmlFor={reasonId}
              className="flex items-center gap-[var(--space-1)] text-label font-semibold text-text"
            >
              Alasan pembatalan
              <span aria-hidden="true" className="text-danger">
                *
              </span>
            </label>
            <textarea
              ref={textareaRef}
              id={reasonId}
              value={reason}
              rows={4}
              maxLength={REASON_MAX}
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(domEvent) => {
                setReason(domEvent.target.value);
                if (error) setError(null);
              }}
              onBlur={() => {
                if (reason.trim().length === 0) {
                  setError("Alasan pembatalan wajib diisi.");
                }
              }}
              placeholder="Tuliskan alasan pembatalan acara…"
              className="min-h-24 w-full rounded-[var(--radius-lg)] border border-border-strong bg-surface px-[var(--space-3)] py-[var(--space-2)] text-body text-text placeholder:text-text-subtle focus:border-primary focus:outline-none aria-invalid:border-danger"
            />
            {error ? (
              <p
                id={errorId}
                role="alert"
                className="text-small text-danger-ink"
              >
                {error}
              </p>
            ) : (
              <p className="text-small text-text-subtle">
                1–1.000 karakter. Alasan dikirim ke seluruh pendaftar.
              </p>
            )}
          </div>

          {formError ? (
            <div className="mt-[var(--space-4)]">
              <Alert tone="danger">{formError}</Alert>
            </div>
          ) : null}

          <div className="mt-[var(--space-6)] flex flex-col-reverse gap-[var(--space-3)] sm:flex-row sm:justify-end">
            <Dialog.Close asChild>
              <Button variant="secondary" disabled={loading}>
                Kembali
              </Button>
            </Dialog.Close>
            <Button
              variant="danger"
              onClick={() => void handleSubmit()}
              disabled={loading}
              aria-busy={loading || undefined}
            >
              {loading ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : null}
              Batalkan acara
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
