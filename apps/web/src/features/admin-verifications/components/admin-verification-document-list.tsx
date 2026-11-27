"use client";

import { useState } from "react";
import {
  CircleCheck,
  CircleDashed,
  ExternalLink,
  FileText,
  LoaderCircle,
} from "lucide-react";
import { formatFileSize } from "@/components/shared/file-dropzone";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import type {
  AdminPreviewUrl,
  VerificationDocument,
} from "@/lib/types/contracts";
import { useAdminPreviewUrl } from "../hooks";

interface DocumentIssue {
  kind: "purged" | "error";
  message: string;
}

export interface AdminVerificationDocumentListProps {
  verificationId: string;
  documents: VerificationDocument[];
  validIds: ReadonlySet<string>;
  onToggleValid: (documentId: string) => void;
  /** Berkas yang tidak dapat divalidasi lagi (mis. sudah dihapus). */
  onDocumentUnavailable: (documentId: string) => void;
  /** Pengajuan yang sudah diputuskan hanya dapat dilihat. */
  readOnly?: boolean;
}

/**
 * Daftar berkas P-16 (A-39/A-40): setiap berkas dapat dipratinjau lewat
 * tautan sementara 120 detik dan ditandai valid. "Tandai valid" adalah
 * gerbang UI semata dan tidak disimpan (RP-05). Berkas `purged` (D-21) atau
 * yang dijawab `404` oleh A-40 ditandai terhapus dan tidak dapat divalidasi.
 */
export function AdminVerificationDocumentList({
  verificationId,
  documents,
  validIds,
  onToggleValid,
  onDocumentUnavailable,
  readOnly = false,
}: AdminVerificationDocumentListProps) {
  const preview = useAdminPreviewUrl();
  const [previews, setPreviews] = useState<Record<string, AdminPreviewUrl>>({});
  const [issues, setIssues] = useState<Record<string, DocumentIssue>>({});

  function handlePreview(document: VerificationDocument) {
    preview.mutate(
      { verificationId, documentId: document.id },
      {
        onSuccess: (data) => {
          setPreviews((current) => ({ ...current, [document.id]: data }));
          window.open(data.url, "_blank", "noopener,noreferrer");
        },
        onError: (error) => {
          const deleted = error instanceof ApiError && error.status === 404;
          const issue: DocumentIssue = deleted
            ? {
                kind: "purged",
                message:
                  "Berkas dihapus sesuai kebijakan retensi. Minta penyelenggara mengunggah ulang dokumen.",
              }
            : {
                kind: "error",
                message:
                  error instanceof ApiError
                    ? error.message
                    : "Gagal membuka berkas. Coba lagi.",
              };

          setIssues((current) => ({ ...current, [document.id]: issue }));
          if (deleted) onDocumentUnavailable(document.id);
        },
      },
    );
  }

  if (documents.length === 0) {
    return (
      <p className="text-small text-text-muted">Belum ada berkas terlampir.</p>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {documents.map((document) => {
        const issue = issues[document.id];
        const unavailable = document.purged || issue?.kind === "purged";
        const valid = validIds.has(document.id);
        const loading =
          preview.isPending && preview.variables?.documentId === document.id;
        const previewUrl = previews[document.id];

        return (
          <li
            key={document.id}
            className="flex flex-col gap-[var(--space-3)] py-[var(--space-4)] first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-[var(--space-3)]">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-canvas text-text-subtle"
              >
                <FileText className="size-5" />
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="break-words text-body font-medium text-text">
                  {document.originalFilename}
                </span>
                <span className="text-micro text-text-subtle">
                  {unavailable
                    ? "Berkas dihapus"
                    : formatFileSize(document.sizeBytes)}
                </span>
                {issue ? (
                  <span
                    role="status"
                    className="mt-[var(--space-1)] text-small text-danger-ink"
                  >
                    {issue.message}
                  </span>
                ) : null}
                {!issue && unavailable ? (
                  <span className="mt-[var(--space-1)] text-small text-text-muted">
                    Berkas dihapus sesuai kebijakan retensi.
                  </span>
                ) : null}
                {previewUrl ? (
                  <a
                    href={previewUrl.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-[var(--space-1)] inline-flex items-center gap-[var(--space-1)] text-small font-semibold text-primary-ink underline-offset-2 hover:underline"
                  >
                    Buka berkas
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-[var(--space-2)] sm:justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handlePreview(document)}
                disabled={unavailable || loading}
                aria-busy={loading}
                aria-label={`Pratinjau ${document.originalFilename}`}
              >
                {loading ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                ) : null}
                Pratinjau
              </Button>

              <Button
                variant="secondary"
                size="sm"
                aria-pressed={valid}
                aria-label={`Tandai valid ${document.originalFilename}`}
                disabled={readOnly || unavailable}
                onClick={() => onToggleValid(document.id)}
              >
                {valid ? (
                  <CircleCheck
                    aria-hidden="true"
                    className="size-4 text-success-ink"
                  />
                ) : (
                  <CircleDashed aria-hidden="true" className="size-4" />
                )}
                {valid ? "Tervalidasi" : "Tandai valid"}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
