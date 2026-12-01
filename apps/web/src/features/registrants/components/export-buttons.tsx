"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, LoaderCircle } from "lucide-react";
import type {
  ExportFormat,
  StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { downloadRegistrantExport } from "../api";

export interface ExportButtonsProps {
  eventId: string;
  /** Menyaring ekspor sesuai tab aktif; kosong berarti semua status. */
  status?: StudentRegistrationFilter;
}

interface ExportMessage {
  tone: "status" | "error";
  text: string;
}

const FORMAT_LABEL: Record<ExportFormat, string> = {
  csv: "CSV",
  xlsx: "Excel",
};

/**
 * Tombol ekspor P-14 (FRONTEND 5.6 `ExportButtons`). Berkas diunduh sebagai
 * blob; status "ekspor disiapkan" ditampilkan selama fetch berjalan dan
 * `429 RATE_LIMITED` dijelaskan beserta waktu tunggu dari `Retry-After`.
 */
export function ExportButtons({ eventId, status }: ExportButtonsProps) {
  const [pendingFormat, setPendingFormat] = useState<ExportFormat | null>(null);
  const [message, setMessage] = useState<ExportMessage | null>(null);

  async function handleExport(format: ExportFormat) {
    setPendingFormat(format);
    setMessage(null);

    try {
      await downloadRegistrantExport(eventId, format, status);
      setMessage({
        tone: "status",
        text: `Ekspor ${FORMAT_LABEL[format]} disiapkan.`,
      });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 429) {
        setMessage({
          tone: "error",
          text:
            caught.retryAfter !== undefined
              ? `Terlalu banyak permintaan. Coba lagi dalam ${caught.retryAfter} detik.`
              : "Terlalu banyak permintaan. Coba lagi nanti.",
        });
      } else {
        setMessage({
          tone: "error",
          text:
            caught instanceof ApiError
              ? caught.message
              : "Gagal menyiapkan ekspor. Coba lagi.",
        });
      }
    } finally {
      setPendingFormat(null);
    }
  }

  const busy = pendingFormat !== null;

  return (
    <div className="flex flex-col gap-[var(--space-2)] w-full sm:w-auto">
      <div className="grid grid-cols-2 gap-2 sm:gap-[var(--space-2)] w-full sm:flex sm:w-auto sm:items-center">
        {(["csv", "xlsx"] as const).map((format) => {
          const loading = pendingFormat === format;
          const Icon = format === "csv" ? Download : FileSpreadsheet;

          return (
            <Button
              key={format}
              type="button"
              variant="secondary"
              className="w-full sm:w-auto justify-center"
              onClick={() => void handleExport(format)}
              disabled={busy}
              aria-busy={loading || undefined}
            >
              {loading ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin shrink-0"
                />
              ) : (
                <Icon aria-hidden="true" className="size-5 shrink-0" />
              )}
              <span className="truncate">Ekspor {FORMAT_LABEL[format]}</span>
            </Button>
          );
        })}
      </div>

      {busy ? (
        <p role="status" className="text-small text-text-muted">
          Ekspor sedang disiapkan…
        </p>
      ) : message ? (
        <p
          role={message.tone === "error" ? "alert" : "status"}
          className={
            message.tone === "error"
              ? "text-small text-danger-ink"
              : "text-small text-success-ink"
          }
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
