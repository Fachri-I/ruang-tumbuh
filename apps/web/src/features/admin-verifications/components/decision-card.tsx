"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { VerificationDecision } from "@ruang-tumbuh/shared";
import { Alert } from "@/components/feedback/alert";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { DateTime } from "@/components/shared/date-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { ApiError, isApiError } from "@/lib/api/errors";
import type { AdminVerificationDetail } from "@/lib/types/contracts";
import { useDecideAdminVerification } from "../hooks";

const DECISION_COPY: Record<
  VerificationDecision,
  { confirmLabel: string; success: string }
> = {
  APPROVED: {
    confirmLabel: "Setujui",
    success: "Pengajuan disetujui. Email penerimaan masuk antrean.",
  },
  REJECTED: {
    confirmLabel: "Tolak",
    success:
      "Pengajuan ditolak. Email penolakan beserta catatan masuk antrean.",
  },
  NEED_MORE_DOCS: {
    confirmLabel: "Minta dokumen tambahan",
    success: "Permintaan dokumen tambahan dikirim ke penyelenggara.",
  },
};

export interface DecisionCardProps {
  detail: AdminVerificationDetail;
  /** Setujui hanya aktif bila seluruh berkas ditandai valid (RP-05). */
  allDocumentsValid: boolean;
}

/**
 * Kartu Keputusan P-16 (A-41). Catatan wajib untuk Tolak dan Minta dokumen
 * tambahan; Setujui hanya aktif setelah semua berkas ditandai valid. Setiap
 * aksi melewati dialog konfirmasi, lalu status diperbarui dari respons A-41.
 */
export function DecisionCard({ detail, allDocumentsValid }: DecisionCardProps) {
  const mutation = useDecideAdminVerification(detail.id);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [target, setTarget] = useState<VerificationDecision | null>(null);

  const decided = detail.status !== "PENDING";

  function openDecision(decision: VerificationDecision) {
    setError(null);
    setNotice(null);

    if (decision !== "APPROVED" && notes.trim().length === 0) {
      setError(
        "Catatan wajib diisi untuk meminta dokumen tambahan atau menolak.",
      );

      return;
    }

    if (notes.length > 2000) {
      setError("Catatan maksimal 2.000 karakter.");

      return;
    }

    setTarget(decision);
  }

  async function confirmDecision() {
    if (!target) return;

    setError(null);

    try {
      await mutation.mutateAsync({
        decision: target,
        notes: notes.trim() === "" ? undefined : notes.trim(),
      });
      setNotice(DECISION_COPY[target].success);
      setTarget(null);
    } catch (caught) {
      if (
        isApiError(caught) &&
        caught.code === "VERIFICATION_ALREADY_DECIDED"
      ) {
        setError(
          "Pengajuan ini sudah diproses admin lain. Data terbaru sedang dimuat.",
        );
      } else if (isApiError(caught) && caught.status === 422) {
        setError(
          caught.details[0]?.message ??
            "Catatan atau keputusan tidak valid. Periksa kembali.",
        );
      } else {
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Gagal menyimpan keputusan. Coba lagi.",
        );
      }
      setTarget(null);
    }
  }

  if (decided) {
    return (
      <section
        aria-labelledby="decision-heading"
        className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
      >
        <div className="border-b border-border pb-[var(--space-4)]">
          <h2 id="decision-heading" className="text-h3 font-semibold text-text">
            Keputusan
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
          <StatusBadge kind="verification" value={detail.status} />
          {detail.reviewedAt ? (
            <span className="text-small text-text-muted">
              <DateTime value={detail.reviewedAt} mode="full" />
            </span>
          ) : null}
        </div>

        <p className="text-small text-text-muted">
          Diputuskan oleh{" "}
          <span className="font-semibold text-text">
            {detail.reviewedBy?.fullName ?? "admin"}
          </span>
          .
        </p>

        {detail.notes ? (
          <p className="rounded-[var(--radius-lg)] border border-border bg-canvas p-[var(--space-3)] text-small text-text">
            {detail.notes}
          </p>
        ) : (
          <p className="text-small text-text-muted">Tidak ada catatan.</p>
        )}

        <p className="border-t border-border pt-[var(--space-4)] text-small text-text-subtle">
          Keputusan akhir tidak dapat diubah lewat halaman ini.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="decision-heading"
      className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
    >
      <div className="border-b border-border pb-[var(--space-4)]">
        <h2 id="decision-heading" className="text-h3 font-semibold text-text">
          Keputusan
        </h2>
      </div>

      {error ? <Alert tone="danger">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <div className="flex flex-col gap-[var(--space-1)]">
        <label
          htmlFor="verification-notes"
          className="text-label font-semibold text-text"
        >
          Catatan
        </label>
        <textarea
          id="verification-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={4}
          maxLength={2000}
          placeholder="Tuliskan catatan verifikasi…"
          aria-describedby="verification-notes-hint"
          className="min-h-[120px] w-full resize-y rounded-[var(--radius-xl)] border border-border-strong bg-surface p-[var(--space-3)] text-body text-text placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <p id="verification-notes-hint" className="text-small text-text-muted">
          Catatan wajib diisi untuk meminta dokumen tambahan atau menolak.
        </p>
      </div>

      <div className="flex flex-col gap-[var(--space-2)]">
        <Button
          onClick={() => openDecision("APPROVED")}
          disabled={!allDocumentsValid || mutation.isPending}
        >
          Setujui
        </Button>
        {!allDocumentsValid ? (
          <p className="text-small text-text-muted">
            Tandai semua berkas valid untuk mengaktifkan Setujui.
          </p>
        ) : null}
        <Button
          variant="secondary"
          onClick={() => openDecision("NEED_MORE_DOCS")}
          disabled={mutation.isPending}
        >
          Minta dokumen tambahan
        </Button>
        <Button
          variant="danger"
          onClick={() => openDecision("REJECTED")}
          disabled={mutation.isPending}
        >
          Tolak
        </Button>
        {mutation.isPending ? (
          <p
            role="status"
            className="flex items-center gap-[var(--space-2)] text-small text-text-muted"
          >
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            Menyimpan keputusan…
          </p>
        ) : null}
      </div>

      <ConfirmDialog
        open={target !== null}
        title={
          target === "APPROVED"
            ? "Setujui pengajuan?"
            : target === "REJECTED"
              ? "Tolak pengajuan?"
              : "Minta dokumen tambahan?"
        }
        description={
          target === "APPROVED"
            ? "Organisasi langsung terverifikasi dan dapat mengelola acara. Keputusan tidak dapat diubah."
            : "Catatan akan dikirim ke penyelenggara lewat email. Pastikan catatan jelas dan dapat ditindaklanjuti."
        }
        confirmLabel={target ? DECISION_COPY[target].confirmLabel : "Simpan"}
        tone={target === "REJECTED" ? "danger" : "default"}
        onConfirm={confirmDecision}
        onClose={() => setTarget(null)}
      />
    </section>
  );
}
