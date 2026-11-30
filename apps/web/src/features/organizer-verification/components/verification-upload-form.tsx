"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/feedback/alert";
import {
  FileDropzone,
  type UploadItem,
} from "@/components/shared/file-dropzone";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import type {
  VerificationLimits,
  VerificationSubmission,
} from "@/lib/types/contracts";
import { uploadFile } from "../api";
import { useSubmitVerification } from "../hooks";

type Feedback = { kind: "success" | "error"; message: string } | null;

export interface VerificationUploadFormProps {
  limits: VerificationLimits;
  submitLabel?: string;
  onSubmitted?: (submission: VerificationSubmission) => void;
}

const DOCUMENT_FIELD = /^documents\.(\d+)\./;

/**
 * FRONTEND 7.4: unggah banyak berkas lewat A-22 (XHR agar progres terlihat),
 * lalu kirim A-21. Tombol kirim tertahan sampai seluruh berkas berstatus
 * `success` (DoD W5-01).
 * Design-stitch exact match for dropzone.
 */
export function VerificationUploadForm({
  limits,
  submitLabel = "Kirim dokumen",
  onSubmitted,
}: VerificationUploadFormProps) {
  const submit = useSubmitVerification();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [objectKeys, setObjectKeys] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Feedback>(null);

  function updateItem(id: string, patch: Partial<UploadItem>) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  async function startUpload(item: UploadItem) {
    updateItem(item.id, { status: "uploading", progress: 0 });

    try {
      const uploaded = await uploadFile(
        item.file,
        "VERIFICATION_DOCUMENT",
        (progress) => updateItem(item.id, { progress }),
      );

      setObjectKeys((current) => ({
        ...current,
        [item.id]: uploaded.objectKey,
      }));
      updateItem(item.id, { status: "success", progress: 100 });
    } catch (error) {
      console.error("[VerificationUploadForm] Gagal mengunggah berkas:", error);
      updateItem(item.id, {
        status: "error",
        errorCode: "UPLOAD_FAILED",
        errorMessage: "Berkas gagal diunggah. Coba lagi.",
      });
    }
  }

  function handleChange(next: UploadItem[]) {
    setObjectKeys((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([id]) =>
          next.some((item) => item.id === id),
        ),
      ),
    );
    setItems(next);

    for (const item of next) {
      if (item.status === "queued") void startUpload(item);
    }
  }

  function applyFileErrors(error: ApiError) {
    for (const detail of error.details) {
      const match = DOCUMENT_FIELD.exec(detail.field ?? "");
      if (!match) continue;

      const item = items[Number(match[1])];
      if (!item) continue;

      updateItem(item.id, {
        status: "error",
        errorMessage: detail.message,
      });
    }
  }

  const allUploaded =
    items.length > 0 &&
    items.every(
      (item) => item.status === "success" && Boolean(objectKeys[item.id]),
    );
  const uploading = items.some(
    (item) => item.status === "queued" || item.status === "uploading",
  );

  async function handleSubmit() {
    if (!allUploaded || submit.isPending) return;

    setFeedback(null);

    try {
      const submission = await submit.mutateAsync({
        documents: items.map((item) => ({
          objectKey: objectKeys[item.id] as string,
          originalFilename: item.name,
          mimeType: item.file.type,
          sizeBytes: item.size,
        })),
      });

      setItems([]);
      setObjectKeys({});
      setFeedback({
        kind: "success",
        message: "Dokumen berhasil dikirim. Admin akan meninjau pengajuan.",
      });
      onSubmitted?.(submission);
    } catch (error) {
      if (error instanceof ApiError) {
        applyFileErrors(error);
        setFeedback({ kind: "error", message: error.message });
        return;
      }

      setFeedback({
        kind: "error",
        message: "Terjadi kesalahan. Coba lagi.",
      });
    }
  }

  // Design-stitch exact hint text
  const designHint = "PDF, JPG, atau PNG. Maksimal 5 berkas dan 5 MB per berkas.";

  return (
    <div className="flex flex-col gap-4">
      <FileDropzone
        accept={limits.allowedMimeTypes}
        maxBytes={limits.maxFileSizeBytes}
        maxFiles={limits.maxFiles}
        value={items}
        onChange={handleChange}
        disabled={submit.isPending}
        hint={designHint}
        className="border-2 border-dashed border-[#CBD5E1] rounded-lg bg-[#F8FAFC] p-6"
        label="Tarik & lepas berkas di sini atau klik untuk unggah"
      />

      {feedback ? (
        <Alert
          tone={feedback.kind === "success" ? "success" : "danger"}
          title={
            feedback.kind === "success"
              ? "Pengajuan terkirim"
              : "Pengajuan gagal dikirim"
          }
        >
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          onClick={handleSubmit}
          disabled={!allUploaded || uploading || submit.isPending}
          aria-busy={submit.isPending}
        >
          {submit.isPending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          {submitLabel}
        </Button>
        <p className="font-small text-small text-text-muted" role="status">
          {items.length === 0
            ? "Pilih 1 sampai 5 berkas untuk diunggah."
            : uploading
              ? "Menunggu semua berkas selesai diunggah…"
              : allUploaded
                ? "Semua berkas siap dikirim."
                : "Perbaiki berkas yang gagal sebelum mengirim."}
        </p>
      </div>
    </div>
  );
}