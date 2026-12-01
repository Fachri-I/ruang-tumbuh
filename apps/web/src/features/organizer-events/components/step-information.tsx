"use client";

import { EVENT_CATEGORY } from "@ruang-tumbuh/shared";
import { CATEGORY_LABELS } from "@/lib/format/category";
import { PosterField } from "./poster-field";
import type { EventStepProps } from "./step-types";
import {
  describedBy,
  WIZARD_INPUT_CLASS,
  WIZARD_INPUT_WITH_ICON_CLASS,
  WIZARD_SELECT_CLASS,
  WIZARD_TEXTAREA_CLASS,
  WizardField,
} from "./wizard-field";

export interface StepInformationProps extends EventStepProps {
  posterUrl: string | null;
  onPosterChange?: (posterKey: string | null, previewUrl?: string | null) => void;
}

/**
 * Langkah 1 P-13: informasi acara. Hanya judul wajib pada draf pertama
 * (D-10); kategori sampai poster boleh menyusul lewat A-27.
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-13_buat-acara/desktop-langkah-1/index.html
 */
export function StepInformation({
  values,
  errors,
  onChange,
  disabled,
  posterUrl,
  onPosterChange,
}: StepInformationProps) {
  return (
    <section
      aria-labelledby="step-information-title"
      className="flex flex-col gap-[var(--space-6)]"
    >
      <div className="flex flex-col gap-[var(--space-2)]">
        <h2 id="step-information-title" className="font-h3 text-h3 text-on-surface font-bold">
          Informasi acara
        </h2>
        <p className="font-body text-body text-text-muted">
          Lengkapi detail esensial agar peserta memahami kegiatan Anda.
        </p>
      </div>

      {/* Field 1: Judul */}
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
          placeholder="Masukkan judul acara..."
        />
      </WizardField>

      {/* Field 2: Kategori */}
      <WizardField
        id="event-category"
        label="Kategori"
        error={errors.category}
        hint="Kategori menentukan warna lencana pada katalog."
      >
        <div className="relative flex items-center">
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
            className={WIZARD_SELECT_CLASS}
          >
            <option className="text-text-subtle" disabled value="">
              Pilih kategori acara...
            </option>
            {EVENT_CATEGORY.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
          <span className="material-symbols-outlined absolute right-3 pointer-events-none text-text-subtle text-[20px]">
            expand_more
          </span>
        </div>
      </WizardField>

      {/* Field 3: Lokasi atau tautan */}
      <WizardField
        id="event-location"
        label="Lokasi atau tautan"
        error={errors.location}
        hint="Alamat ruang kegiatan, atau tautan rapat daring (http/https)."
        counter={`${values.location.length}/255`}
      >
        <div className="relative flex items-center">
          <span className="material-symbols-outlined absolute left-3 text-text-subtle text-[20px] pointer-events-none">
            location_on
          </span>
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
            className={WIZARD_INPUT_WITH_ICON_CLASS}
            placeholder="Contoh: Gedung Rektorat Lt. 3 atau tautan Zoom..."
          />
        </div>
      </WizardField>

      {/* Field 4: Deskripsi */}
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
          rows={5}
          maxLength={10000}
          disabled={disabled}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy("event-description", {
            hint: "Mendukung Markdown. Untuk acara berbayar, tulis instruksi transfer manual di sini.",
            error: errors.description,
          })}
          onChange={(event) => onChange("description", event.target.value)}
          className={WIZARD_TEXTAREA_CLASS}
          placeholder="Tuliskan deskripsi lengkap acara..."
        />
        <p className="font-small text-small text-text-subtle flex items-center gap-[var(--space-2)]">
          <span className="material-symbols-outlined text-[16px] text-text-subtle">info</span>
          Untuk acara berbayar, tulis instruksi transfer manual di deskripsi.
        </p>
      </WizardField>

      {/* Field 5: Poster */}
      <PosterField
        posterKey={values.posterKey}
        posterUrl={posterUrl}
        category={values.category}
        onChange={(posterKey, previewUrl) => {
          onChange("posterKey", posterKey);
          onPosterChange?.(posterKey, previewUrl);
        }}
        disabled={disabled}
      />
    </section>
  );
}