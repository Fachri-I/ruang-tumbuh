import { DateTime } from "@/components/shared/date-time";
import type { VerificationSubmission } from "@/lib/types/contracts";
import { VerificationDocumentList } from "./verification-document-list";

export interface VerificationHistoryProps {
  history: VerificationSubmission[];
}

/**
 * P-11: riwayat pengajuan sebelumnya (terbaru dulu) - design-stitch exact match.
 * Timeline style dengan vertical line dan dots untuk setiap status.
 */
export function VerificationHistory({ history }: VerificationHistoryProps) {
  if (history.length === 0) return null;

  // Map status to dot color
  const getDotClass = (status: VerificationSubmission["status"]) => {
    switch (status) {
      case "PENDING":
        return "bg-warning-ink ring-4 ring-warning-bg";
      case "APPROVED":
        return "bg-success-ink ring-4 ring-success-bg";
      case "REJECTED":
        return "bg-danger-ink ring-4 ring-danger-bg";
      case "NEED_MORE_DOCS":
        return "bg-info-ink ring-4 ring-info-bg";
      default:
        return "bg-success-ink ring-4 ring-success-bg";
    }
  };

  const getStatusLabel = (status: VerificationSubmission["status"]) => {
    switch (status) {
      case "PENDING":
        return "Menunggu tinjauan admin";
      case "APPROVED":
        return "Terverifikasi";
      case "REJECTED":
        return "Ditolak";
      case "NEED_MORE_DOCS":
        return "Perlu dokumen tambahan";
      default:
        return status;
    }
  };

  return (
    <section
      aria-labelledby="verification-history-title"
      className="bg-surface rounded-xl p-6 shadow-sm border border-border flex flex-col"
    >
      <h2 id="verification-history-title" className="font-h4 text-h4 text-[#0F172A] mb-4">
        Riwayat pengajuan
      </h2>

      <div className="flex flex-col">
        {history.map((submission, index) => (
          <div
            key={submission.id}
            className="flex gap-4 relative"
            style={{ paddingBottom: index === history.length - 1 ? 0 : "1.5rem" }}
          >
            {/* Vertical line - only show if not last item */}
            {index < history.length - 1 && (
              <div className="absolute top-2.5 left-[5px] bottom-0 w-[2px] bg-border" />
            )}
            {/* Dot */}
            <div
              className={`relative z-10 w-3 h-3 rounded-full shrink-0 mt-1 ${getDotClass(submission.status)}`}
            />
            {/* Content */}
            <div className="flex flex-col">
              <span className="font-small text-small text-text-subtle">
                {DateTime({ value: submission.createdAt, mode: "full" })}
              </span>
              <span className="font-body text-body font-semibold text-[#0F172A] mt-0.5">
                {getStatusLabel(submission.status)}
              </span>
              <p className="font-body text-body text-text-muted mt-0.5">
                {submission.notes
                  ? submission.notes
                  : submission.status === "PENDING"
                    ? "Dokumen berhasil diajukan dan masuk dalam antrean verifikasi."
                    : submission.status === "APPROVED"
                      ? "Dokumen legalitas organisasi Anda telah diverifikasi."
                      : submission.status === "REJECTED"
                        ? "Pengajuan verifikasi organisasi Anda ditolak."
                        : "Dokumen tambahan telah diunggah dan menunggu tinjauan."}
              </p>

              {submission.documents.length > 0 && (
                <div className="mt-3">
                  <VerificationDocumentList
                    documents={submission.documents}
                    label={`Berkas pengajuan ${submission.id}`}
                  />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}