import { FileText } from "lucide-react";
import { formatFileSize } from "@/components/shared/file-dropzone";
import type { VerificationDocument } from "@/lib/types/contracts";

export interface VerificationDocumentListProps {
  documents: VerificationDocument[];
  label?: string;
}

/**
 * Daftar berkas pengajuan (P-11). Kontrak A-20 tidak memuat URL berkas, jadi
 * baris hanya menampilkan nama, ukuran, dan status retensi D-21.
 */
export function VerificationDocumentList({
  documents,
  label = "Berkas pengajuan",
}: VerificationDocumentListProps) {
  if (documents.length === 0) {
    return (
      <p className="text-small text-text-muted">Belum ada berkas terlampir.</p>
    );
  }

  return (
    <ul aria-label={label} className="flex flex-col gap-[var(--space-2)]">
      {documents.map((document) => (
        <li
          key={document.id}
          className="flex items-center gap-[var(--space-3)] rounded-[var(--radius-lg)] border border-border bg-canvas p-[var(--space-3)]"
        >
          <FileText
            aria-hidden="true"
            className="size-4 shrink-0 text-text-subtle"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-small font-medium text-text">
              {document.originalFilename}
            </p>
            <p className="text-micro text-text-subtle">
              {formatFileSize(document.sizeBytes)}
            </p>
          </div>
          <span className="shrink-0 text-micro font-medium text-text-muted">
            {document.purged ? "Sudah dihapus" : "Terkirim"}
          </span>
        </li>
      ))}
    </ul>
  );
}
