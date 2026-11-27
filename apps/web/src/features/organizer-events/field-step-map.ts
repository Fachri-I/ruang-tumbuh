/**
 * FRONTEND 5.5: field pemilik tiap langkah wizard P-13. Dipakai memetakan
 * `details[].field` dari `422` (`EVENT_INCOMPLETE`, `DATE_IN_PAST`,
 * `DEADLINE_AFTER_EVENT`) ke langkah yang harus dibuka.
 */
export const FIELD_STEP: Record<string, 1 | 2 | 3> = {
  title: 1,
  category: 1,
  location: 1,
  description: 1,
  posterKey: 1,
  eventDate: 2,
  registrationDeadline: 2,
  maxQuota: 2,
  requiresSelection: 2,
  dynamicFormSchema: 3,
};

export type WizardStep = 1 | 2 | 3 | 4;

/**
 * Langkah pemilik sebuah field. Field bersarang (`dynamicFormSchema.0.label`)
 * mengikuti akar sebelum titik pertama; field tak dikenal mengembalikan
 * `null` agar pemanggil memakai langkah aktif.
 */
export function stepForField(field: string | undefined): 1 | 2 | 3 | null {
  if (!field) return null;

  const root = field.split(".")[0] ?? "";

  return FIELD_STEP[root] ?? null;
}

/** Langkah terkecil dari daftar field; `null` bila tidak ada yang dikenali. */
export function firstStepForFields(
  fields: Array<string | undefined>,
): 1 | 2 | 3 | null {
  const steps = fields
    .map(stepForField)
    .filter((step): step is 1 | 2 | 3 => step !== null);

  return steps.length > 0 ? (Math.min(...steps) as 1 | 2 | 3) : null;
}
