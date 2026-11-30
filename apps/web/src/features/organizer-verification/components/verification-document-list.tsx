import { formatFileSize } from "@/components/shared/file-dropzone";
import type { VerificationDocument } from "@/lib/types/contracts";

export interface VerificationDocumentListProps {
  documents: VerificationDocument[];
  label?: string;
}

/**
 * Daftar berkas pengajuan (P-11) - design-stitch exact match.
 * Menampilkan: ikon file, nama berkas, ukuran, status "Terkirim" dengan check hijau.
 */
export function VerificationDocumentList({
  documents,
  label = "Berkas pengajuan",
}: VerificationDocumentListProps) {
  if (documents.length === 0) {
    return (
      <p className="font-body text-body text-text-muted">Belum ada berkas terlampir.</p>
    );
  }

  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {documents.map((document, index) => (
        <li
          key={document.id || index}
          className="flex items-center justify-between p-3 rounded-lg bg-canvas"
        >
          <div className="flex items-center gap-3 min-w-0">
            <svg
              aria-hidden="true"
              className="w-5 h-5 text-text-muted shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
            >
              <path
                d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="flex flex-col min-w-0">
              <span className="font-body text-body font-medium text-[#0F172A] truncate">
                {document.originalFilename}
              </span>
              <span className="font-small text-small text-text-subtle">
                {formatFileSize(document.sizeBytes)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 pl-3">
            <svg
              aria-hidden="true"
              className="w-4 h-4 text-success-ink shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
            >
              <path
                d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-small text-small text-success-ink font-semibold">Terkirim</span>
          </div>
        </li>
      ))}
    </ul>
  );
}