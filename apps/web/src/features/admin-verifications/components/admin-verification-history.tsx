import { DateTime } from "@/components/shared/date-time";
import { StatusBadge } from "@/components/shared/status-badge";
import type {
  AdminVerificationDetail,
  VerificationSubmission,
} from "@/lib/types/contracts";

export interface AdminVerificationHistoryProps {
  detail: AdminVerificationDetail;
}

/**
 * Riwayat pengajuan P-16 (A-39). `history` memuat pengajuan lain organisasi
 * yang sama; pengajuan saat ini ditambahkan di akhir agar garis waktu
 * menampilkan urutan lengkap.
 */
export function AdminVerificationHistory({
  detail,
}: AdminVerificationHistoryProps) {
  const entries: VerificationSubmission[] = [
    ...detail.history,
    {
      id: detail.id,
      status: detail.status,
      notes: detail.notes,
      createdAt: detail.createdAt,
      reviewedAt: detail.reviewedAt,
      documents: detail.documents,
    },
  ].sort((left, right) => left.createdAt.localeCompare(right.createdAt));

  return (
    <section
      aria-labelledby="admin-verification-history-heading"
      className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
    >
      <div className="border-b border-border pb-[var(--space-4)]">
        <h2
          id="admin-verification-history-heading"
          className="text-h3 font-semibold text-text"
        >
          Riwayat pengajuan
        </h2>
      </div>

      {entries.length === 1 ? (
        <p className="mt-[var(--space-4)] text-small text-text-muted">
          Ini pengajuan pertama organisasi.
        </p>
      ) : null}

      <ol className="mt-[var(--space-4)] flex flex-col gap-[var(--space-5)]">
        {entries.map((entry, index) => (
          <li key={entry.id} className="flex gap-[var(--space-3)]">
            <span
              aria-hidden="true"
              className="mt-1.5 flex size-3 shrink-0 rounded-[var(--radius-full)] border-2 border-primary bg-surface"
            />
            <div className="flex min-w-0 flex-col gap-[var(--space-1)]">
              <p className="text-micro text-text-subtle">
                <DateTime value={entry.createdAt} mode="full" />
              </p>
              <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                <StatusBadge kind="verification" value={entry.status} />
                <span className="text-small text-text">
                  {index === entries.length - 1
                    ? "Pengajuan saat ini"
                    : "Pengajuan sebelumnya"}
                </span>
              </div>
              {entry.reviewedAt ? (
                <p className="text-small text-text-muted">
                  Ditinjau <DateTime value={entry.reviewedAt} mode="full" />
                </p>
              ) : null}
              {entry.notes ? (
                <p className="text-small text-text">{entry.notes}</p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
