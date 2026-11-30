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
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-13_buat-acara/desktop-langkah-3/index.html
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
      className="flex flex-col gap-[var(--space-6)]"
    >
      <div className="flex flex-col gap-[var(--space-2)]">
        <h2 id="step-form-title" className="font-h2 text-h2 text-on-surface font-bold">
          Formulir Pendaftaran Tambahan
        </h2>
        <p className="font-body text-body text-text-muted mt-1">
          Tambahkan pertanyaan untuk pendaftar (opsional).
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