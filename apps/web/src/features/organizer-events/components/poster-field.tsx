"use client";

import { ImagePlus, Trash } from "lucide-react";
import { useState } from "react";
import { UPLOAD_LIMITS } from "@ruang-tumbuh/shared";
import type { EventCategory } from "@ruang-tumbuh/shared";
import { EventPoster } from "@/components/shared/event-poster";
import {
  FileDropzone,
  type UploadItem,
} from "@/components/shared/file-dropzone";
import { Button } from "@/components/ui/button";
import { uploadFile } from "@/lib/upload/upload-file";

export interface PosterFieldProps {
  posterKey: string | null;
  posterUrl: string | null;
  category: EventCategory | "";
  onChange: (posterKey: string | null, previewUrl?: string | null) => void;
  disabled?: boolean;
}

/**
 * Poster P-13: satu berkas lewat `FileDropzone`, diunggah ke storage dengan
 * A-22 (`purpose = POSTER`). `posterKey` disimpan pada form; `null` berarti
 * tanpa poster.
 */
export function PosterField({
  posterKey,
  posterUrl,
  category,
  onChange,
  disabled = false,
}: PosterFieldProps) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const limits = UPLOAD_LIMITS.POSTER;

  function updateItem(id: string, patch: Partial<UploadItem>) {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  async function startUpload(item: UploadItem) {
    updateItem(item.id, { status: "uploading", progress: 0 });

    try {
      const uploaded = await uploadFile("POSTER", item.file, (progress) =>
        updateItem(item.id, { progress }),
      );

      const previewUrl = URL.createObjectURL(item.file);
      updateItem(item.id, { status: "success", progress: 100 });
      onChange(uploaded.objectKey, previewUrl);
    } catch {
      updateItem(item.id, {
        status: "error",
        errorCode: "UPLOAD_FAILED",
        errorMessage: "Poster gagal diunggah. Coba lagi.",
      });
    }
  }

  function handleChange(next: UploadItem[]) {
    setItems(next);

    if (next.length === 0) {
      onChange(null);
      return;
    }

    for (const item of next) {
      if (item.status === "queued") void startUpload(item);
    }
  }

  const showPreview = Boolean(posterUrl) && items.length === 0;

  return (
    <div className="flex flex-col gap-[var(--space-3)]">
      <div className="flex flex-col gap-[var(--space-1)]">
        <span className="text-label font-semibold text-text">Poster acara</span>
        <p className="text-small text-text-subtle">
          Opsional. JPG, PNG, atau WebP maksimal 2 MB dengan rasio 16:9.
        </p>
      </div>

      {showPreview ? (
        <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:items-end">
          <EventPoster
            category={category === "" ? "LAINNYA" : category}
            posterUrl={posterUrl}
            title="Pratinjau poster"
            sizes="(max-width: 640px) 100vw, 320px"
            className="max-w-[320px]"
          />
          <Button
            type="button"
            variant="ghost"
            onClick={() => onChange(null)}
            disabled={disabled}
          >
            <Trash aria-hidden="true" className="size-4" />
            Hapus poster
          </Button>
        </div>
      ) : (
        <FileDropzone
          accept={[...limits.ALLOWED_MIMES]}
          maxBytes={limits.MAX_SIZE_BYTES}
          maxFiles={1}
          value={items}
          onChange={handleChange}
          disabled={disabled}
          label="Pilih poster atau seret ke sini"
          hint="Satu berkas. Poster membantu peserta mengenali acara Anda."
        />
      )}

      {posterKey && !showPreview ? (
        <p className="flex items-center gap-[var(--space-1)] text-small text-success-ink">
          <ImagePlus aria-hidden="true" className="size-4" />
          Poster siap disimpan.
        </p>
      ) : null}
    </div>
  );
}
