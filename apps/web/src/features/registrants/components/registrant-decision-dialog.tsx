"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useId, useState } from "react";
import { LoaderCircle } from "lucide-react";
import {
  RejectRegistrantRequestSchema,
  type RejectRegistrantRequest,
} from "@ruang-tumbuh/shared";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import type { Registrant } from "@/lib/types/contracts";
import { registrantInitials } from "./registrant-table";
import { useAcceptRegistrant, useRejectRegistrant } from "../hooks";

export interface RegistrantDecisionDialogProps {
  eventId: string;
  registrant: Registrant | null;
  currentRegistered: number;
  maxQuota: number | null;
  onClose: () => void;
  onDecided: (registrant: Registrant) => void;
}

const NOTE_MAX = 1000;

function RegistrantSummary({ registrant }: { registrant: Registrant }) {
  return (
    <div className="mt-[var(--space-4)] flex min-w-0 items-center gap-[var(--space-3)] rounded-[var(--radius-lg)] bg-canvas p-[var(--space-3)]">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-label font-semibold text-primary-ink"
      >
        {registrantInitials(registrant.student.fullName)}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-small font-semibold text-text">
          {registrant.student.fullName}
        </span>
        <span className="truncate text-small text-text-muted">
          {registrant.student.email}
        </span>
      </span>
    </div>
  );
}

function useDecisionError() {
  const [error, setError] = useState<string | null>(null);

  return {
    error,
    clear: () => setError(null),
    from: (caught: unknown, fallback: string) => {
      setError(caught instanceof ApiError ? caught.message : fallback);
    },
  };
}

/**
 * Dialog Terima P-14 (A-32). Menyebut kuota yang akan terpakai; galat
 * `409 QUOTA_FULL`, `SELECTION_NOT_ENABLED`, `REGISTRATION_NOT_PENDING`,
 * `EVENT_CANCELLED`, dan `EVENT_ENDED` tampil di dalam dialog agar pengguna
 * tidak kehilangan konteks.
 */
export function AcceptRegistrantDialog({
  eventId,
  registrant,
  currentRegistered,
  maxQuota,
  onClose,
  onDecided,
}: RegistrantDecisionDialogProps) {
  const accept = useAcceptRegistrant(eventId);
  const { error, clear, from } = useDecisionError();

  useEffect(() => {
    clear();
  }, [registrant?.id]);

  async function handleAccept() {
    if (!registrant) return;

    clear();

    try {
      const decided = await accept.mutateAsync(registrant.id);

      onDecided(decided);
      onClose();
    } catch (caught) {
      from(caught, "Gagal menerima pendaftar. Coba lagi.");
    }
  }

  const loading = accept.isPending;
  const nextTotal = currentRegistered + 1;

  return (
    <Dialog.Root
      open={registrant !== null}
      onOpenChange={(open) => {
        if (!open && !loading) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40" />
        <Dialog.Content
          aria-modal="true"
          onEscapeKeyDown={(event) => {
            if (loading) event.preventDefault();
          }}
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2*var(--space-4))] w-[calc(100%-2*var(--space-4))] max-w-[440px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-lg focus:outline-none"
        >
          <Dialog.Title className="text-h3 font-bold text-text">
            Terima pendaftar?
          </Dialog.Title>
          <Dialog.Description className="mt-[var(--space-2)] text-body text-text-muted">
            Pendaftar akan menerima email konfirmasi dan tiket acara.
          </Dialog.Description>

          {registrant ? <RegistrantSummary registrant={registrant} /> : null}

          <p className="mt-[var(--space-4)] text-body text-text-muted">
            {maxQuota === null ? (
              "Kuota acara tidak dibatasi."
            ) : (
              <>
                Kuota terpakai:{" "}
                <span className="font-semibold text-text">{nextTotal}</span> /{" "}
                <span className="font-semibold text-text">{maxQuota}</span>.
              </>
            )}
          </p>

          {error ? (
            <div className="mt-[var(--space-4)]">
              <Alert tone="danger">{error}</Alert>
            </div>
          ) : null}

          <div className="mt-[var(--space-6)] flex flex-col-reverse gap-[var(--space-3)] sm:flex-row sm:justify-end">
            <Dialog.Close asChild>
              <Button variant="secondary" disabled={loading}>
                Kembali
              </Button>
            </Dialog.Close>
            <Button
              onClick={() => void handleAccept()}
              disabled={loading}
              aria-busy={loading || undefined}
            >
              {loading ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : null}
              Terima
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * Dialog Tolak P-14 (A-33). Catatan opsional maksimal 1.000 karakter;
 * penolakan bersifat final dan tidak mengubah kuota.
 */
export function RejectRegistrantDialog({
  eventId,
  registrant,
  onClose,
  onDecided,
}: RegistrantDecisionDialogProps) {
  const reject = useRejectRegistrant(eventId);
  const noteId = useId();
  const errorId = useId();
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const { error, clear, from } = useDecisionError();

  useEffect(() => {
    setNote("");
    setNoteError(null);
    clear();
  }, [registrant?.id]);

  async function handleReject() {
    if (!registrant) return;

    const parsed = RejectRegistrantRequestSchema.safeParse({ note });

    if (!parsed.success) {
      setNoteError(
        parsed.error.issues[0]?.message ?? "Catatan maksimal 1.000 karakter.",
      );
      return;
    }

    setNoteError(null);
    clear();

    const input: RejectRegistrantRequest =
      parsed.data.note && parsed.data.note.length > 0 ? parsed.data : {};

    try {
      const decided = await reject.mutateAsync({
        registrationId: registrant.id,
        input,
      });

      onDecided(decided);
      onClose();
    } catch (caught) {
      from(caught, "Gagal menolak pendaftar. Coba lagi.");
    }
  }

  const loading = reject.isPending;

  return (
    <Dialog.Root
      open={registrant !== null}
      onOpenChange={(open) => {
        if (!open && !loading) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40" />
        <Dialog.Content
          aria-modal="true"
          onEscapeKeyDown={(event) => {
            if (loading) event.preventDefault();
          }}
          className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2*var(--space-4))] w-[calc(100%-2*var(--space-4))] max-w-[480px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-lg focus:outline-none"
        >
          <Dialog.Title className="text-h3 font-bold text-text">
            Tolak pendaftar?
          </Dialog.Title>
          <Dialog.Description className="mt-[var(--space-2)] text-body text-text-muted">
            Penolakan bersifat final. Kuota acara tidak berkurang dan pendaftar
            diberi tahu melalui email.
          </Dialog.Description>

          {registrant ? <RegistrantSummary registrant={registrant} /> : null}

          <div className="mt-[var(--space-4)] flex flex-col gap-[var(--space-2)]">
            <label
              htmlFor={noteId}
              className="text-label font-semibold text-text"
            >
              Catatan{" "}
              <span className="font-normal text-text-subtle">(opsional)</span>
            </label>
            <textarea
              id={noteId}
              value={note}
              rows={3}
              maxLength={NOTE_MAX}
              aria-invalid={noteError ? true : undefined}
              aria-describedby={noteError ? errorId : undefined}
              onChange={(event) => {
                setNote(event.target.value);
                if (noteError) setNoteError(null);
              }}
              placeholder="Tuliskan alasan penolakan jika diperlukan…"
              className="min-h-24 w-full rounded-[var(--radius-lg)] border border-border-strong bg-surface px-[var(--space-3)] py-[var(--space-2)] text-body text-text placeholder:text-text-subtle focus:border-primary focus:outline-none aria-invalid:border-danger"
            />
            {noteError ? (
              <p
                id={errorId}
                role="alert"
                className="text-small text-danger-ink"
              >
                {noteError}
              </p>
            ) : (
              <p className="text-small text-text-subtle">
                Catatan maksimal 1.000 karakter dan ikut dikirim ke pendaftar.
              </p>
            )}
          </div>

          {error ? (
            <div className="mt-[var(--space-4)]">
              <Alert tone="danger">{error}</Alert>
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
              onClick={() => void handleReject()}
              disabled={loading}
              aria-busy={loading || undefined}
            >
              {loading ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : null}
              Tolak
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
