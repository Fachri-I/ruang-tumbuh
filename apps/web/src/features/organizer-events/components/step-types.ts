import type { EventFormKey, EventFormValues } from "../form-values";

/** Galat per field form P-13; kunci mengikuti `EventFormValues`. */
export type EventFormErrors = Partial<Record<EventFormKey, string>>;

export interface EventStepProps {
  values: EventFormValues;
  errors: EventFormErrors;
  onChange: <K extends EventFormKey>(key: K, value: EventFormValues[K]) => void;
  /** `true` bila acara `ENDED`/`CANCELLED`: seluruh kontrol hanya baca. */
  disabled: boolean;
}
