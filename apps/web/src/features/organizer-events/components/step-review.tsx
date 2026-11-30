"use client";

import { ArrowRight } from "lucide-react";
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

interface ReviewSectionProps {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}

/** Bagian ringkasan per kategori (Informasi, Waktu, Kuota & Seleksi, Form Pendaftaran) */
function ReviewSection({ title, icon, children }: ReviewSectionProps) {
  return (
    <section className="flex flex-col gap-[var(--space-4)]">
      <div className="flex items-center gap-[var(--space-2)]">
        <span aria-hidden="true" className="text-text-muted">{icon}</span>
        <h3 className="font-h3 text-h3 text-on-surface font-semibold">{title}</h3>
      </div>
      <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-surface p-[var(--space-4)]">
        {children}
      </div>
    </section>
  );
}

interface ReviewRowProps {
  label: string;
  value: string | null;
  step: WizardStep;
  onGoToStep: (step: WizardStep) => void;
  dateTime?: string | null;
  isDateTime?: boolean;
}

/** Baris ringkasan dengan tombol "Ubah" */
function ReviewRow({ label, value, step, onGoToStep, dateTime, isDateTime = false }: ReviewRowProps) {
  const missing = value === null && !dateTime;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--space-3)] py-[var(--space-2)] border-b border-border last:border-b-0">
      <div className="flex items-center gap-[var(--space-3)] min-w-0">
        <dt className="font-body text-body text-text-muted shrink-0">{label}</dt>
        <dd className="flex items-center gap-[var(--space-2)]">
          {isDateTime && dateTime ? (
            <DateTime value={dateTime} className="font-body text-body text-on-surface" />
          ) : (
            <span className={`font-body text-body ${missing ? "text-danger" : "text-on-surface"}`}>
              {missing ? "Belum diisi" : value}
            </span>
          )}
        </dd>
      </div>
      <Button
        type="button"
        variant="ghost"
        className="h-9 px-[var(--space-3)] font-label text-label font-semibold text-primary-ink hover:bg-primary-soft shrink-0"
        onClick={() => onGoToStep(step)}
        aria-label={`${missing ? "Lengkapi" : "Ubah"} ${label}`}
      >
        <span className="flex items-center gap-1">
          <span>Ubah</span>
          <ArrowRight aria-hidden="true" className="size-4" />
        </span>
      </Button>
    </div>
  );
}

/**
 * Langkah 4 P-13: ringkasan sebelum terbit. Setiap baris dapat kembali ke
 * langkah pemiliknya (FRONTEND 5.5).
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-13_buat-acara/desktop-langkah-4/index.html
 */
export function StepReview({
  values,
  errors: _errors,
  onChange: _onChange,
  disabled: _disabled,
  posterUrl,
  onGoToStep,
}: StepReviewProps) {
  const eventDate = toIso(values.eventDate);
  const deadline = toIso(values.registrationDeadline);
  const questions = values.dynamicFormSchema;

  return (
    <section
      aria-labelledby="step-review-title"
      className="flex flex-col gap-[var(--space-6)]"
    >
      <div className="flex flex-col gap-[var(--space-2)]">
        <h2 id="step-review-title" className="font-h2 text-h2 text-on-surface font-bold">
          Tinjau dan Terbitkan
        </h2>
        <p className="font-body text-body text-text-muted">
          Periksa kembali kelengkapan detail kegiatan sebelum dipublikasikan ke publik.
        </p>
      </div>

      {/* Poster + Judul + Kategori */}
      <div className="flex flex-col gap-[var(--space-6)] sm:flex-row sm:items-start sm:justify-between">
        <EventPoster
          category={values.category === "" ? "LAINNYA" : values.category}
          posterUrl={posterUrl}
          title={values.title.trim() || "Pratinjau poster acara"}
          sizes="(max-width: 640px) 100vw, 320px"
          className="w-full sm:w-[320px] shrink-0 rounded-xl"
        />

        <div className="flex flex-col gap-[var(--space-4)] flex-1 min-w-0">
          <ReviewSection title="Informasi" icon={<span className="material-symbols-outlined text-[24px]">info</span>}>
            <ReviewRow label="Judul" value={values.title.trim() || null} step={1} onGoToStep={onGoToStep} />
            <ReviewRow label="Kategori" value={values.category === "" ? null : CATEGORY_LABELS[values.category]} step={1} onGoToStep={onGoToStep} />
            <ReviewRow label="Lokasi" value={values.location.trim() || null} step={1} onGoToStep={onGoToStep} />
            <ReviewRow
              label="Deskripsi"
              value={values.description.trim().length > 0 ? "Sudah diisi" : null}
              step={1}
              onGoToStep={onGoToStep}
            />
          </ReviewSection>

          <ReviewSection title="Waktu" icon={<span className="material-symbols-outlined text-[24px]">schedule</span>}>
            <ReviewRow label="Waktu pelaksanaan" value={values.eventDate || null} step={2} onGoToStep={onGoToStep} dateTime={eventDate} isDateTime />
            <ReviewRow label="Batas pendaftaran" value={values.registrationDeadline || null} step={2} onGoToStep={onGoToStep} dateTime={deadline} isDateTime />
          </ReviewSection>

          <ReviewSection title="Kuota & Seleksi" icon={<span className="material-symbols-outlined text-[24px]">group</span>}>
            <ReviewRow label="Kuota" value={values.maxQuota ? `${values.maxQuota} orang` : null} step={2} onGoToStep={onGoToStep} />
            <ReviewRow label="Seleksi peserta" value={values.requiresSelection ? "Ya" : "Tidak"} step={2} onGoToStep={onGoToStep} />
          </ReviewSection>

          <ReviewSection title="Form Pendaftaran" icon={<span className="material-symbols-outlined text-[24px]">description</span>}>
            <ReviewRow
              label="Pertanyaan tambahan"
              value={questions.length === 0 ? "Tidak ada" : `${questions.length} pertanyaan`}
              step={3}
              onGoToStep={onGoToStep}
            />
            {questions.length > 0 && (
              <div className="flex flex-col gap-1">
                <ul className="flex flex-col gap-1">
                  {questions.map((field, index) => (
                    <li key={field.field} className="flex items-center gap-2 text-sm text-text-muted pl-8">
                      <span className="w-5 h-5 flex items-center justify-center rounded-full bg-surface-container text-text-subtle font-micro text-micro shrink-0">
                        {index + 1}
                      </span>
                      <span className="font-body text-body text-text">{field.label}</span>
                      <span className="font-micro text-micro text-text-subtle">
                        ({FIELD_TYPE_LABELS[field.type]}{field.required ? ", wajib" : ""})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </ReviewSection>
        </div>
      </div>

      {/* Catatan akhir */}
      <p className="font-small text-small text-text-muted flex items-center gap-1.5">
        <span className="material-symbols-outlined text-[16px]">info</span>
        Pilihan seleksi dan kuota awal terkunci setelah acara terbit.
      </p>
    </section>
  );
}