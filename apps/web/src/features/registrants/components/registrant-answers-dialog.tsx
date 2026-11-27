"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { DynamicFormField } from "@ruang-tumbuh/shared";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import type { Registrant } from "@/lib/types/contracts";

export interface RegistrantAnswersDialogProps {
  registrant: Registrant | null;
  schema: DynamicFormField[];
  requiresSelection: boolean;
  onClose: () => void;
}

/** Format jawaban sesuai tipe field untuk ditampilkan di dialog P-14. */
export function formatRegistrantAnswer(
  value: string | number | boolean | null | undefined,
  type: DynamicFormField["type"],
): string {
  if (value === undefined || value === null || value === "") {
    return "Tidak dijawab";
  }

  if (type === "checkbox") return value ? "Ya" : "Tidak";

  return String(value);
}

/**
 * Dialog "Jawaban pendaftar" P-14: pasangan label dan jawaban mengikuti
 * `meta.event.dynamicFormSchema` A-31, bukan urutan kunci objek respons.
 */
export function RegistrantAnswersDialog({
  registrant,
  schema,
  requiresSelection,
  onClose,
}: RegistrantAnswersDialogProps) {
  return (
    <Dialog.Root
      open={registrant !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-text/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2*var(--space-4))] w-[calc(100%-2*var(--space-4))] max-w-[520px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-lg focus:outline-none">
          <div className="flex items-center justify-between gap-[var(--space-3)]">
            <Dialog.Title className="text-h3 font-bold text-text">
              Jawaban pendaftar
            </Dialog.Title>
            <span className="inline-flex items-center rounded-[var(--radius-full)] bg-canvas px-[var(--space-2)] py-0.5 text-label font-semibold text-text-subtle">
              Form tambahan
            </span>
          </div>
          <Dialog.Description className="sr-only">
            Jawaban formulir pendaftaran dari mahasiswa pada acara ini.
          </Dialog.Description>

          {registrant ? (
            <>
              <div className="mt-[var(--space-4)] flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-lg)] bg-canvas px-[var(--space-3)] py-[var(--space-2)]">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-small font-semibold text-text">
                    {registrant.student.fullName}
                  </span>
                  <span className="truncate text-small text-text-muted">
                    {registrant.student.email}
                    {registrant.student.nim
                      ? ` · NIM ${registrant.student.nim}`
                      : ""}
                  </span>
                </div>
                <StatusBadge
                  kind="registration"
                  value={registrant.status}
                  requiresSelection={requiresSelection}
                />
              </div>

              {schema.length === 0 ? (
                <p className="mt-[var(--space-5)] rounded-[var(--radius-lg)] border border-border bg-canvas p-[var(--space-4)] text-small text-text-muted">
                  Acara ini tidak meminta jawaban tambahan.
                </p>
              ) : (
                <dl className="mt-[var(--space-5)] flex flex-col gap-[var(--space-4)]">
                  {schema.map((field) => (
                    <div
                      key={field.field}
                      className="flex flex-col gap-[var(--space-1)]"
                    >
                      <dt className="text-label font-semibold text-text-muted">
                        {field.label}
                      </dt>
                      <dd className="whitespace-pre-wrap break-words rounded-[var(--radius-lg)] bg-canvas p-[var(--space-3)] text-body text-text">
                        {formatRegistrantAnswer(
                          registrant.dynamicFormResponses[field.field],
                          field.type,
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {registrant.decisionNote ? (
                <div className="mt-[var(--space-4)] rounded-[var(--radius-lg)] border border-border bg-canvas p-[var(--space-3)]">
                  <p className="text-label font-semibold text-text-muted">
                    Catatan seleksi
                  </p>
                  <p className="mt-[var(--space-1)] whitespace-pre-wrap text-body text-text">
                    {registrant.decisionNote}
                  </p>
                </div>
              ) : null}
            </>
          ) : null}

          <div className="mt-[var(--space-6)] flex justify-end">
            <Dialog.Close asChild>
              <Button variant="secondary">Tutup</Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
