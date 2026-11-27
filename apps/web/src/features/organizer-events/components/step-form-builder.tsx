"use client";

import { DynamicFormBuilder } from "./dynamic-form-builder";
import type { EventStepProps } from "./step-types";

export interface StepFormBuilderProps extends EventStepProps {
  /** D-11: `PUBLISHED` dan sudah ada pendaftar. */
  locked: boolean;
}

/**
 * Langkah 3 P-13: builder form pendaftaran. Acara `ENDED`/`CANCELLED` juga
 * hanya baca; `locked` mengikuti D-11 opsi A.
 */
export function StepFormBuilder({
  values,
  onChange,
  disabled,
  locked,
}: StepFormBuilderProps) {
  return (
    <section
      aria-labelledby="step-form-title"
      className="flex flex-col gap-[var(--space-5)]"
    >
      <div className="flex flex-col gap-[var(--space-1)]">
        <h2 id="step-form-title" className="text-h3 font-bold text-text">
          Form pendaftaran
        </h2>
        <p className="text-body text-text-muted">
          Tambahkan pertanyaan khusus kegiatan. Pendaftar tetap mengisi nama dan
          NIM dari profil akun.
        </p>
      </div>

      <DynamicFormBuilder
        value={values.dynamicFormSchema}
        onChange={(fields) => onChange("dynamicFormSchema", fields)}
        locked={disabled || locked}
      />
    </section>
  );
}
