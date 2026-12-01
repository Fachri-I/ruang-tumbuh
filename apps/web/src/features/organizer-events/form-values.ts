import type {
  CreateEventRequest,
  DynamicFormField,
  EventCategory,
  UpdateEventRequest,
} from "@ruang-tumbuh/shared";
import type { OrganizerEvent } from "@/lib/types/contracts";

/**
 * Nilai form P-13. Tanggal disimpan sebagai `datetime-local` (waktu lokal
 * pengguna) dan kuota sebagai string agar input kosong dapat dibedakan dari
 * angka 0. Konversi ke bentuk API dilakukan sebelum validasi/kirim.
 */
export interface EventFormValues {
  title: string;
  category: EventCategory | "";
  location: string;
  description: string;
  posterKey: string | null;
  eventDate: string;
  eventEndDate?: string;
  timeZone?: "WIB" | "WITA" | "WIT";
  registrationDeadline: string;
  maxQuota: string;
  requiresSelection: boolean;
  dynamicFormSchema: DynamicFormField[];
}

export type EventFormKey = keyof EventFormValues;

export const EMPTY_EVENT_FORM: EventFormValues = {
  title: "",
  category: "",
  location: "",
  description: "",
  posterKey: null,
  eventDate: "",
  eventEndDate: "",
  timeZone: "WIB",
  registrationDeadline: "",
  maxQuota: "",
  requiresSelection: false,
  dynamicFormSchema: [],
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** ISO 8601 UTC menjadi nilai `datetime-local` pada zona perangkat. */
export function toDateTimeLocal(iso: string | null): string {
  if (!iso) return "";

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "";

  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join("T");
}

/**
 * `datetime-local` ditafsirkan sebagai waktu lokal. Komponen tanggal dipecah
 * manual agar perilakunya sama di semua peramban (string tanpa zona).
 */
export function fromDateTimeLocal(value: string): Date | null {
  if (!value) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);

  if (!match) return null;

  const [, year, month, day, hour, minute] = match;
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
  );

  return Number.isNaN(date.getTime()) ? null : date;
}

/** A-26 menjadi nilai form; field `null` menjadi string kosong. */
export function fromOrganizerEvent(event: OrganizerEvent): EventFormValues {
  return {
    title: event.title,
    category: event.category ?? "",
    location: event.location ?? "",
    description: event.description ?? "",
    posterKey: event.posterKey,
    eventDate: toDateTimeLocal(event.eventDate),
    eventEndDate: "",
    timeZone: "WIB",
    registrationDeadline: toDateTimeLocal(event.registrationDeadline),
    maxQuota: event.maxQuota === null ? "" : String(event.maxQuota),
    requiresSelection: event.requiresSelection,
    dynamicFormSchema: event.dynamicFormSchema,
  };
}

function textOrNull(value: string): string | null {
  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : null;
}

function quotaOrNull(value: string): number | null {
  const trimmed = value.trim();

  return trimmed.length > 0 ? Number(trimmed) : null;
}

/** Bentuk API langkah 1 (A-25/A-27); teks kosong menjadi `null` (D-10). */
export function toStep1Input(values: EventFormValues) {
  return {
    title: values.title.trim(),
    category: values.category === "" ? null : values.category,
    location: textOrNull(values.location),
    description: textOrNull(values.description),
    posterKey: values.posterKey,
  };
}

/** Bentuk API langkah 2 (A-25/A-27). */
export function toStep2Input(values: EventFormValues) {
  return {
    eventDate: fromDateTimeLocal(values.eventDate),
    registrationDeadline: fromDateTimeLocal(values.registrationDeadline),
    maxQuota: quotaOrNull(values.maxQuota),
    requiresSelection: values.requiresSelection,
  };
}

/** Bentuk API langkah 3 (A-25/A-27). */
export function toStep3Input(values: EventFormValues) {
  return { dynamicFormSchema: values.dynamicFormSchema };
}

/** Bentuk API langkah 4 (`eventPublishSchema`). */
export function toPublishInput(values: EventFormValues) {
  return {
    ...toStep1Input(values),
    ...toStep2Input(values),
    dynamicFormSchema: values.dynamicFormSchema,
  };
}

/** Body A-25: seluruh field dikirim; yang kosong bernilai `null`. */
export function buildCreateBody(values: EventFormValues): CreateEventRequest {
  return {
    title: values.title.trim(),
    category: values.category === "" ? null : values.category,
    location: textOrNull(values.location),
    description: textOrNull(values.description),
    posterKey: values.posterKey,
    eventDate: fromDateTimeLocal(values.eventDate) ?? undefined,
    registrationDeadline:
      fromDateTimeLocal(values.registrationDeadline) ?? undefined,
    maxQuota: quotaOrNull(values.maxQuota) ?? undefined,
    requiresSelection: values.requiresSelection,
    dynamicFormSchema: values.dynamicFormSchema,
  };
}

/**
 * Body A-27: hanya field yang berubah (FRONTEND 5.5). `posterKey` dan teks
 * opsional mengirim `null` untuk mengosongkan (D-10).
 */
export function buildUpdateBody(
  values: EventFormValues,
  dirty: ReadonlySet<EventFormKey>,
): UpdateEventRequest {
  const body: UpdateEventRequest = {};

  if (dirty.has("title")) body.title = values.title.trim();
  if (dirty.has("category")) {
    body.category = values.category === "" ? null : values.category;
  }
  if (dirty.has("location")) body.location = textOrNull(values.location);
  if (dirty.has("description")) {
    body.description = textOrNull(values.description);
  }
  if (dirty.has("posterKey")) body.posterKey = values.posterKey;
  if (dirty.has("eventDate")) {
    body.eventDate = fromDateTimeLocal(values.eventDate);
  }
  if (dirty.has("registrationDeadline")) {
    body.registrationDeadline = fromDateTimeLocal(values.registrationDeadline);
  }
  if (dirty.has("maxQuota")) body.maxQuota = quotaOrNull(values.maxQuota);
  if (dirty.has("requiresSelection")) {
    body.requiresSelection = values.requiresSelection;
  }
  if (dirty.has("dynamicFormSchema")) {
    body.dynamicFormSchema = values.dynamicFormSchema;
  }

  return body;
}

function isSameValue(
  key: EventFormKey,
  a: EventFormValues,
  b: EventFormValues,
) {
  if (key === "dynamicFormSchema") {
    return (
      JSON.stringify(a.dynamicFormSchema) ===
      JSON.stringify(b.dynamicFormSchema)
    );
  }

  return a[key] === b[key];
}

/** Field yang berbeda dari nilai awal; dipakai `buildUpdateBody`. */
export function diffEventForm(
  current: EventFormValues,
  baseline: EventFormValues,
): Set<EventFormKey> {
  const keys: EventFormKey[] = [
    "title",
    "category",
    "location",
    "description",
    "posterKey",
    "eventDate",
    "registrationDeadline",
    "maxQuota",
    "requiresSelection",
    "dynamicFormSchema",
  ];

  return new Set(keys.filter((key) => !isSameValue(key, current, baseline)));
}
