import { DateTime } from "@/components/shared/date-time";
import { StatusBadge } from "@/components/shared/status-badge";
import type { VerificationSubmission } from "@/lib/types/contracts";
import { VerificationDocumentList } from "./verification-document-list";

export interface VerificationHistoryProps {
  history: VerificationSubmission[];
}

/**
 * P-11: riwayat pengajuan sebelumnya (terbaru dulu). Berkas lama tetap
 * tercantum walau objeknya sudah dihapus sesuai retensi (D-21).
 */
export function VerificationHistory({ history }: VerificationHistoryProps) {
  if (history.length === 0) return null;

  return (
    <section
      aria-labelledby="verification-history-title"
      className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
    >
      <h2
        id="verification-history-title"
        className="text-h3 font-semibold text-text"
      >
        Riwayat pengajuan
      </h2>

      <ol className="mt-[var(--space-4)] flex flex-col gap-[var(--space-4)]">
        {history.map((submission) => (
          <li
            key={submission.id}
            className="rounded-[var(--radius-lg)] border border-border bg-canvas p-[var(--space-4)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
              <StatusBadge kind="verification" value={submission.status} />
              <p className="text-small text-text-muted">
                Diajukan <DateTime value={submission.createdAt} mode="full" />
              </p>
            </div>

            {submission.reviewedAt ? (
              <p className="mt-[var(--space-1)] text-small text-text-muted">
                Ditinjau <DateTime value={submission.reviewedAt} mode="full" />
              </p>
            ) : null}

            {submission.notes ? (
              <p className="mt-[var(--space-2)] text-small text-text">
                {submission.notes}
              </p>
            ) : null}

            <div className="mt-[var(--space-3)]">
              <VerificationDocumentList
                documents={submission.documents}
                label={`Berkas pengajuan ${submission.id}`}
              />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
