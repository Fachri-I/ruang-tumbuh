"use client";

import {
  CircleCheck,
  CloudUpload,
  FileText,
  Trash,
  TriangleExclamationPoint,
} from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/utils";

export type UploadStatus = "queued" | "uploading" | "success" | "error";

export type UploadErrorCode =
  "FILE_TYPE_NOT_ALLOWED" | "FILE_TOO_LARGE" | "UPLOAD_FAILED";

/**
 * Satu berkas dalam antrean unggah. `progress` 0–100 diisi lapisan unggah
 * (presigned PUT pada W5); komponen hanya menampilkan statusnya.
 */
export interface UploadItem {
  id: string;
  file: File;
  name: string;
  size: number;
  progress: number;
  status: UploadStatus;
  errorCode?: UploadErrorCode;
  errorMessage?: string;
}

export interface FileDropzoneProps {
  /** Daftar MIME yang diterima, misalnya `["application/pdf"]`. */
  accept: string[];
  maxBytes: number;
  maxFiles: number;
  value: UploadItem[];
  onChange: (items: UploadItem[]) => void;
  label?: string;
  hint?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";

  const units = ["B", "KB", "MB", "GB"] as const;
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  const rounded =
    unitIndex === 0 ? Math.round(size) : Math.round(size * 10) / 10;

  return `${rounded.toLocaleString("id-ID")} ${units[unitIndex]}`;
}

function matchesAccept(file: File, accept: string[]): boolean {
  return accept.some((mime) => {
    if (mime.endsWith("/*")) return file.type.startsWith(mime.slice(0, -1));

    return file.type === mime;
  });
}

function createUploadItem(file: File): UploadItem {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${file.name}-${file.size}-${Date.now()}`,
    file,
    name: file.name,
    size: file.size,
    progress: 0,
    status: "queued",
  };
}

/**
 * Zona unggah UIUX 4: klik atau seret berkas, validasi tipe dan ukuran,
 * daftar berkas dengan progres, status, dan tombol hapus. Kode galat memakai
 * `FILE_TYPE_NOT_ALLOWED`/`FILE_TOO_LARGE` dari kontrak 3.8.2.
 */
export function FileDropzone({
  accept,
  maxBytes,
  maxFiles,
  value,
  onChange,
  label = "Pilih berkas atau seret ke sini",
  hint,
  disabled = false,
  id,
  className,
}: FileDropzoneProps) {
  const generatedId = useId();
  const inputId = id ?? `dropzone-${generatedId.replace(/:/g, "")}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const defaultHint = `Maksimal ${formatFileSize(maxBytes)} per berkas, ${maxFiles} berkas.`;

  function openPicker() {
    if (!disabled) inputRef.current?.click();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openPicker();
    }
  }

  function addFiles(fileList: FileList | null) {
    if (!fileList || disabled) return;

    const incoming = Array.from(fileList);
    const nextErrors: string[] = [];
    const accepted: UploadItem[] = [];

    for (const file of incoming) {
      if (value.length + accepted.length >= maxFiles) {
        nextErrors.push(`Maksimal ${maxFiles} berkas dalam satu pengajuan.`);
        break;
      }

      if (!matchesAccept(file, accept)) {
        nextErrors.push(
          `${file.name}: format berkas tidak didukung. Pilih ${accept.join(", ")}.`,
        );
        continue;
      }

      if (file.size > maxBytes) {
        nextErrors.push(
          `${file.name} melebihi ${formatFileSize(maxBytes)}. Kompres berkas atau pilih berkas lain.`,
        );
        continue;
      }

      accepted.push(createUploadItem(file));
    }

    setErrors(nextErrors);

    if (accepted.length > 0) onChange([...value, ...accepted]);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(event.target.files);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  }

  return (
    <div className={cn("flex flex-col gap-[var(--space-3)]", className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-disabled={disabled || undefined}
        aria-describedby={`${inputId}-hint`}
        onClick={openPicker}
        onKeyDown={handleKeyDown}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed p-[var(--space-6)] text-center transition-colors",
          dragging
            ? "border-primary bg-primary-soft"
            : "border-border-strong bg-canvas hover:bg-primary-soft",
          disabled && "cursor-not-allowed opacity-60 hover:bg-canvas",
        )}
      >
        <span className="mb-[var(--space-2)] flex size-12 items-center justify-center rounded-[var(--radius-full)] bg-surface text-text-subtle shadow-sm">
          <CloudUpload
            aria-hidden="true"
            className="size-6"
            strokeWidth={1.75}
          />
        </span>
        <span className="text-body font-semibold text-text">{label}</span>
        <span
          id={`${inputId}-hint`}
          className="mt-[var(--space-1)] max-w-sm text-small text-text-subtle"
        >
          {hint ?? defaultHint}
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple={maxFiles > 1}
          accept={accept.join(",")}
          disabled={disabled}
          onChange={handleChange}
          className="sr-only"
          tabIndex={-1}
        />
      </div>

      {errors.length > 0 ? (
        <div role="alert" className="text-small text-danger-ink">
          <ul className="flex flex-col gap-[var(--space-1)]">
            {errors.map((message) => (
              <li
                key={message}
                className="flex items-start gap-[var(--space-1)]"
              >
                <TriangleExclamationPoint
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0"
                />
                {message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {value.length > 0 ? (
        <ul className="flex flex-col gap-[var(--space-2)]">
          {value.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-[var(--space-3)] rounded-[var(--radius-lg)] border border-border bg-surface p-[var(--space-3)]"
            >
              <FileText
                aria-hidden="true"
                className="size-4 shrink-0 text-text-subtle"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-small font-medium text-text">
                  {item.name}
                </p>
                <p className="text-micro text-text-subtle">
                  {formatFileSize(item.size)}
                </p>
                {item.status === "uploading" ? (
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={item.progress}
                    aria-label={`Mengunggah ${item.name}`}
                    className="mt-[var(--space-1)] h-1 w-full overflow-hidden rounded-[var(--radius-full)] bg-border"
                  >
                    <div
                      className="h-full rounded-[var(--radius-full)] bg-primary transition-[width]"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                ) : null}
                {item.status === "error" ? (
                  <p className="mt-[var(--space-1)] flex items-center gap-[var(--space-1)] text-micro text-danger-ink">
                    <TriangleExclamationPoint
                      aria-hidden="true"
                      className="size-3 shrink-0"
                    />
                    {item.errorMessage ?? "Berkas gagal diunggah."}
                  </p>
                ) : null}
              </div>
              {item.status === "success" ? (
                <span className="text-success-ink">
                  <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
                  <span className="sr-only">Berhasil diunggah</span>
                </span>
              ) : null}
              <button
                type="button"
                aria-label={`Hapus ${item.name}`}
                onClick={() =>
                  onChange(value.filter((current) => current.id !== item.id))
                }
                className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-text-subtle hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Trash aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
