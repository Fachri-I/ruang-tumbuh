"use client";

import { Pencil } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import { EventPoster } from "@/components/shared/event-poster";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS } from "@/lib/format/category";
import type { WizardStep } from "../field-step-map";
import { fromDateTimeLocal } from "../form-values";
import { FIELD_TYPE_LABELS } from "./dynamic-form-builder";
import type { EventStepProps } from "./step-types";

export interface StepReviewProps extends EventStepProps {
  posterUrl: string | null;
  onGoToStep: (step: WizardStep) => void;
}

function toIso(value: string): string | null {
  return fromDateTimeLocal(value)?.toISOString() ?? null;
}

interface ReviewRowProps {
  label: string;
  /** Teks nilai; `null` berarti belum diisi. */
  value: string | null;
  /** Waktu ISO pilihan, dirender dengan `DateTime`. */
  dateTime?: string | null;
  step: WizardStep;
  onGoToStep: (step: WizardStep) => void;
}

function ReviewRow({
  label,
  value,
  dateTime,
  step,
  onGoToStep,
}: ReviewRowProps) {
  const missing = value === null && !dateTime;

  return (
    <div className="flex flex-col gap-[var(--space-1)] border-b border-border py-[var(--space-3)] last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-[var(--space-4)]">
      <dt className="text-small font-medium text-text-subtle">{label}</dt>
      <dd className="flex flex-wrap items-center justify-between gap-[var(--space-2)] sm:justify-end">
        <span
          className={
            missing
              ? "text-body font-semibold text-danger-ink"
              : "text-body text-text"
          }
        >
          {dateTime ? <DateTime value={dateTime} /> : (value ?? "Belum diisi")}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onGoToStep(step)}
          aria-label={`${missing ? "Lengkapi" : "Ubah"} ${label}`}
        >
          <Pencil aria-hidden="true" className="size-4" />
          {missing ? "Lengkapi" : "Ubah"}
        </Button>
      </dd>
    </div>
  );
}

/**
 * Langkah 4 P-13: ringkasan sebelum terbit. Setiap baris dapat kembali ke
 * langkah pemiliknya (FRONTEND 5.5).
 */
export function StepReview({ values, posterUrl, onGoToStep }: StepReviewProps) {
  const eventDate = toIso(values.eventDate);
  const deadline = toIso(values.registrationDeadline);
  const questions = values.dynamicFormSchema;

  return (
    <section
      aria-labelledby="step-review-title"
      className="flex flex-col gap-[var(--space-5)]"
    >
      <div className="flex flex-col gap-[var(--space-1)]">
        <h2 id="step-review-title" className="text-h3 font-bold text-text">
          Tinjau dan terbitkan
        </h2>
        <p className="text-body text-text-muted">
          Periksa kembali kelengkapan detail kegiatan sebelum dipublikasikan ke
          publik.
        </p>
      </div>

      <div className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm">
        <div className="flex flex-col gap-[var(--space-3)] sm:flex-row">
          <EventPoster
            category={values.category === "" ? "LAINNYA" : values.category}
            posterUrl={posterUrl}
            title={values.title.trim() || "Pratinjau poster acara"}
            sizes="(max-width: 640px) 100vw, 240px"
            className="max-w-[240px] shrink-0"
          />

          <dl className="min-w-0 flex-1">
            <ReviewRow
              label="Judul"
              value={values.title.trim() || null}
              step={1}
              onGoToStep={onGoToStep}
            />
            <ReviewRow
              label="Kategori"
              value={
                values.category === "" ? null : CATEGORY_LABELS[values.category]
              }
              step={1}
              onGoToStep={onGoToStep}
            />
            <ReviewRow
              label="Lokasi"
              value={values.location.trim() || null}
              step={1}
              onGoToStep={onGoToStep}
            />
            <ReviewRow
              label="Deskripsi"
              value={
                values.description.trim().length > 0 ? "Sudah diisi" : null
              }
              step={1}
              onGoToStep={onGoToStep}
            />
            <ReviewRow
              label="Waktu pelaksanaan"
              value={values.eventDate || null}
              dateTime={eventDate}
              step={2}
              onGoToStep={onGoToStep}
            />
            <ReviewRow
              label="Batas pendaftaran"
              value={values.registrationDeadline || null}
              dateTime={deadline}
              step={2}
              onGoToStep={onGoToStep}
            />
            <ReviewRow
              label="Kuota"
              value={values.maxQuota ? `${values.maxQuota} orang` : null}
              step={2}
              onGoToStep={onGoToStep}
            />
            <ReviewRow
              label="Seleksi peserta"
              value={values.requiresSelection ? "Ya" : "Tidak"}
              step={2}
              onGoToStep={onGoToStep}
            />
            <ReviewRow
              label="Pertanyaan tambahan"
              value={
                questions.length === 0
                  ? "Tidak ada"
                  : `${questions.length} pertanyaan`
              }
              step={3}
              onGoToStep={onGoToStep}
            />
          </dl>
        </div>

        {questions.length > 0 ? (
          <div className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-lg)] bg-canvas p-[var(--space-3)]">
            <p className="text-label font-semibold text-text-subtle">
              Pertanyaan pendaftaran
            </p>
            <ul className="flex flex-col gap-[var(--space-1)] text-small text-text">
              {questions.map((field, index) => (
                <li key={field.field}>
                  {index + 1}. {field.label}{" "}
                  <span className="text-text-subtle">
                    ({FIELD_TYPE_LABELS[field.type]}
                    {field.required ? ", wajib" : ""})
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="text-small text-text-subtle">
          Pilihan seleksi dan kuota awal terkunci setelah acara terbit.
        </p>
      </div>
    </section>
  );
}
