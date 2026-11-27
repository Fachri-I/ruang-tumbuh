"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "default" | "danger";
  onConfirm: () => Promise<void>;
  onClose: () => void;
  cancelLabel?: string;
  /** Catatan tambahan, misalnya kolom alasan atau ringkasan akibat. */
  children?: ReactNode;
  className?: string;
}

/**
 * Dialog konfirmasi UIUX 4 memakai Radix Dialog: fokus terkunci, Esc menutup,
 * fokus kembali ke pemicu. Tombol aksi menampilkan spinner dan `aria-busy`
 * selama `onConfirm` berjalan; dialog baru ditutup setelah promise selesai.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  tone = "default",
  onConfirm,
  onClose,
  cancelLabel = "Kembali",
  children,
  className,
}: ConfirmDialogProps) {
  const [loading, setLoading] = useState(false);

  async function handleConfirm() {
    setLoading(true);

    try {
      await onConfirm();
      onClose();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !loading) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40" />
        <Dialog.Content
          aria-modal="true"
          onEscapeKeyDown={(event) => {
            if (loading) event.preventDefault();
          }}
          className={cn(
            "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2*var(--space-4))] max-w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-lg focus:outline-none",
            className,
          )}
        >
          <Dialog.Title className="text-h3 font-bold text-text">
            {title}
          </Dialog.Title>
          <Dialog.Description className="mt-[var(--space-2)] text-body text-text-muted">
            {description}
          </Dialog.Description>

          {children ? (
            <div className="mt-[var(--space-4)]">{children}</div>
          ) : null}

          <div className="mt-[var(--space-6)] flex flex-col-reverse gap-[var(--space-3)] sm:flex-row sm:justify-end">
            <Dialog.Close asChild>
              <Button variant="secondary" disabled={loading}>
                {cancelLabel}
              </Button>
            </Dialog.Close>
            <Button
              variant={tone === "danger" ? "danger" : "primary"}
              onClick={handleConfirm}
              disabled={loading}
              aria-busy={loading}
            >
              {loading ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                />
              ) : null}
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
