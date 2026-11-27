"use client";

import { EVENT_CATEGORY } from "@ruang-tumbuh/shared";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { CATEGORY_LABELS } from "@/lib/format/category";
import { PosterField } from "./poster-field";
import type { EventStepProps } from "./step-types";
import {
  describedBy,
  WIZARD_INPUT_CLASS,
  WIZARD_TEXTAREA_CLASS,
  WizardField,
} from "./wizard-field";

export interface StepInformationProps extends EventStepProps {
  posterUrl: string | null;
}

/**
 * Langkah 1 P-13: informasi acara. Hanya judul wajib pada draf pertama
 * (D-10); kategori sampai poster boleh menyusul lewat A-27.
 */
export function StepInformation({
  values,
  errors,
  onChange,
  disabled,
  posterUrl,
}: StepInformationProps) {
  return (
    <section
      aria-labelledby="step-information-title"
      className="flex flex-col gap-[var(--space-5)]"
    >
      <div className="flex flex-col gap-[var(--space-1)]">
        <h2 id="step-information-title" className="text-h3 font-bold text-text">
          Informasi acara
        </h2>
        <p className="text-body text-text-muted">
          Lengkapi detail esensial agar peserta memahami kegiatan Anda.
        </p>
      </div>

      <WizardField
        id="event-title"
        label="Judul acara"
        required
        error={errors.title}
        hint="1 sampai 255 karakter. Judul tampil pada katalog dan e-ticket."
        counter={`${values.title.length}/255`}
      >
        <input
          id="event-title"
          value={values.title}
          maxLength={255}
          disabled={disabled}
          required
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describedBy("event-title", {
            hint: "1 sampai 255 karakter. Judul tampil pada katalog dan e-ticket.",
            error: errors.title,
          })}
          onChange={(event) => onChange("title", event.target.value)}
          className={WIZARD_INPUT_CLASS}
        />
      </WizardField>

      <WizardField
        id="event-category"
        label="Kategori"
        error={errors.category}
        hint="Kategori menentukan warna lencana pada katalog."
      >
        <select
          id="event-category"
          value={values.category}
          disabled={disabled}
          aria-invalid={errors.category ? true : undefined}
          aria-describedby={describedBy("event-category", {
            hint: "Kategori menentukan warna lencana pada katalog.",
            error: errors.category,
          })}
          onChange={(event) =>
            onChange(
              "category",
              event.target.value as EventStepProps["values"]["category"],
            )
          }
          className={WIZARD_INPUT_CLASS}
        >
          <option value="">Pilih kategori acara…</option>
          {EVENT_CATEGORY.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </select>
      </WizardField>

      <WizardField
        id="event-location"
        label="Lokasi atau tautan"
        error={errors.location}
        hint="Alamat ruang kegiatan, atau tautan rapat daring (http/https)."
        counter={`${values.location.length}/255`}
      >
        <input
          id="event-location"
          value={values.location}
          maxLength={255}
          disabled={disabled}
          aria-invalid={errors.location ? true : undefined}
          aria-describedby={describedBy("event-location", {
            hint: "Alamat ruang kegiatan, atau tautan rapat daring (http/https).",
            error: errors.location,
          })}
          onChange={(event) => onChange("location", event.target.value)}
          className={WIZARD_INPUT_CLASS}
        />
      </WizardField>

      <WizardField
        id="event-description"
        label="Deskripsi"
        error={errors.description}
        hint="Mendukung Markdown. Untuk acara berbayar, tulis instruksi transfer manual di sini."
        counter={`${values.description.length}/10000`}
      >
        <textarea
          id="event-description"
          value={values.description}
          rows={8}
          maxLength={10000}
          disabled={disabled}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy("event-description", {
            hint: "Mendukung Markdown. Untuk acara berbayar, tulis instruksi transfer manual di sini.",
            error: errors.description,
          })}
          onChange={(event) => onChange("description", event.target.value)}
          className={WIZARD_TEXTAREA_CLASS}
        />
      </WizardField>

      {values.description.trim().length > 0 ? (
        <div className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-xl)] border border-border bg-canvas p-[var(--space-4)]">
          <p className="text-label font-semibold text-text-subtle">
            Pratinjau deskripsi
          </p>
          <MarkdownContent source={values.description} />
        </div>
      ) : null}

      <PosterField
        posterKey={values.posterKey}
        posterUrl={posterUrl}
        category={values.category}
        onChange={(posterKey) => onChange("posterKey", posterKey)}
        disabled={disabled}
      />
    </section>
  );
}
