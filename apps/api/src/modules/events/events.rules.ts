import { HttpStatus } from "@nestjs/common";
import type { EventStatus, UpdateEventRequest } from "@ruang-tumbuh/shared";
import type { NewEvent } from "@ruang-tumbuh/db";
import { DomainError, type ErrorDetail } from "../../common/errors/domain-error.js";

const VALIDATION_MESSAGE = "Validasi data permintaan gagal";

export function eventNotEditable(): DomainError {
  return new DomainError(
    "EVENT_NOT_EDITABLE",
    HttpStatus.CONFLICT,
    "Acara yang sudah selesai atau dibatalkan tidak dapat diubah.",
  );
}

export function eventNotDeletable(): DomainError {
  return new DomainError(
    "EVENT_NOT_DELETABLE",
    HttpStatus.CONFLICT,
    "Hanya draf yang dapat dihapus. Acara yang sudah terbit hanya dapat dibatalkan.",
  );
}

export function eventNotCancellable(): DomainError {
  return new DomainError(
    "EVENT_NOT_EDITABLE",
    HttpStatus.CONFLICT,
    "Hanya acara terbit yang belum selesai yang dapat dibatalkan.",
  );
}

export function fieldLocked(): DomainError {
  return new DomainError(
    "FIELD_LOCKED",
    HttpStatus.CONFLICT,
    "Pilihan seleksi tidak dapat diubah setelah acara terbit.",
  );
}

export function formLocked(): DomainError {
  return new DomainError(
    "FORM_LOCKED",
    HttpStatus.CONFLICT,
    "Formulir pendaftaran tidak dapat diubah karena acara sudah memiliki pendaftar.",
  );
}

export function quotaBelowRegistered(): DomainError {
  return new DomainError(
    "QUOTA_BELOW_REGISTERED",
    HttpStatus.CONFLICT,
    "Kuota tidak boleh lebih kecil dari jumlah pendaftar saat ini.",
  );
}

export function validationFailed(details: ErrorDetail[]): DomainError {
  return new DomainError(
    "VALIDATION_FAILED",
    HttpStatus.UNPROCESSABLE_ENTITY,
    VALIDATION_MESSAGE,
    details,
  );
}

export interface EventDateFields {
  eventDate: Date | null;
  registrationDeadline: Date | null;
}

export interface EditableEvent {
  status: EventStatus;
  eventDate: Date | null;
}

/** A-27: `CANCELLED` dan `PUBLISHED` yang sudah `ENDED` terkunci. */
export function assertEditable(event: EditableEvent, now: Date): void {
  if (event.status === "CANCELLED") {
    throw eventNotEditable();
  }

  if (
    event.status === "PUBLISHED" &&
    event.eventDate !== null &&
    now.getTime() >= event.eventDate.getTime()
  ) {
    throw eventNotEditable();
  }
}

/** A-30: hanya `DRAFT` yang dapat dihapus. */
export function assertDeletable(status: EventStatus): void {
  if (status !== "DRAFT") {
    throw eventNotDeletable();
  }
}

/**
 * A-29: hanya `PUBLISHED` yang belum `ENDED` dapat dibatalkan. `DRAFT`
 * dihapus lewat A-30, sedangkan `CANCELLED` dan acara selesai bersifat final.
 */
export function assertCancellable(event: EditableEvent, now: Date): void {
  if (event.status !== "PUBLISHED") {
    throw eventNotCancellable();
  }

  if (event.eventDate !== null && now.getTime() >= event.eventDate.getTime()) {
    throw eventNotCancellable();
  }
}

function isBlank(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim().length === 0)
  );
}

const REQUIRED_FIELDS = [
  { field: "title", message: "Judul acara wajib diisi." },
  { field: "category", message: "Kategori acara wajib dipilih." },
  { field: "location", message: "Lokasi acara wajib diisi." },
  { field: "description", message: "Deskripsi acara wajib diisi." },
  { field: "eventDate", message: "Tanggal acara wajib diisi." },
  {
    field: "registrationDeadline",
    message: "Batas pendaftaran wajib diisi.",
  },
  { field: "maxQuota", message: "Kuota acara wajib diisi." },
] as const;

/**
 * A-28/A-27 pada acara terbit: setiap field wajib yang kosong menjadi satu
 * detail `EVENT_INCOMPLETE`, bukan berhenti pada field pertama.
 */
export function assertComplete(
  event: Record<(typeof REQUIRED_FIELDS)[number]["field"], unknown>,
): void {
  const missing = REQUIRED_FIELDS.filter(({ field }) => isBlank(event[field]));

  if (missing.length > 0) {
    throw validationFailed(
      missing.map(({ field, message }) => ({
        field,
        code: "EVENT_INCOMPLETE",
        message,
      })),
    );
  }
}

/**
 * A-27: validasi silang memakai nilai gabungan (lama + perubahan).
 * `DATE_IN_PAST` hanya diperiksa untuk field tanggal yang benar-benar diubah.
 */
export function assertCrossFields(
  merged: EventDateFields,
  patch: UpdateEventRequest,
  now: Date,
): void {
  const details: ErrorDetail[] = [];

  if (
    patch.eventDate !== undefined &&
    patch.eventDate !== null &&
    patch.eventDate.getTime() <= now.getTime()
  ) {
    details.push({
      field: "eventDate",
      code: "DATE_IN_PAST",
      message: "Tanggal acara harus di masa depan.",
    });
  }

  if (
    patch.registrationDeadline !== undefined &&
    patch.registrationDeadline !== null &&
    patch.registrationDeadline.getTime() <= now.getTime()
  ) {
    details.push({
      field: "registrationDeadline",
      code: "DATE_IN_PAST",
      message: "Batas pendaftaran harus di masa depan.",
    });
  }

  if (
    merged.eventDate !== null &&
    merged.registrationDeadline !== null &&
    merged.registrationDeadline.getTime() > merged.eventDate.getTime()
  ) {
    details.push({
      field: "registrationDeadline",
      code: "DEADLINE_AFTER_EVENT",
      message: "Batas pendaftaran tidak boleh melewati tanggal acara.",
    });
  }

  if (details.length > 0) {
    throw validationFailed(details);
  }
}

/** A-28: draf harus lengkap dan tanggalnya masih di masa depan. */
export function assertPublishable(
  event: EventDateFields & Record<(typeof REQUIRED_FIELDS)[number]["field"], unknown>,
  now: Date,
): void {
  assertComplete(event);

  const details: ErrorDetail[] = [];

  if (event.eventDate === null || event.eventDate.getTime() <= now.getTime()) {
    details.push({
      field: "eventDate",
      code: "DATE_IN_PAST",
      message: "Tanggal acara harus di masa depan.",
    });
  }

  if (
    event.registrationDeadline === null ||
    event.registrationDeadline.getTime() <= now.getTime()
  ) {
    details.push({
      field: "registrationDeadline",
      code: "DATE_IN_PAST",
      message: "Batas pendaftaran harus di masa depan.",
    });
  }

  if (
    event.eventDate !== null &&
    event.registrationDeadline !== null &&
    event.registrationDeadline.getTime() > event.eventDate.getTime()
  ) {
    details.push({
      field: "registrationDeadline",
      code: "DEADLINE_AFTER_EVENT",
      message: "Batas pendaftaran tidak boleh melewati tanggal acara.",
    });
  }

  if (details.length > 0) {
    throw validationFailed(details);
  }
}

/**
 * S-11: pemetaan kolom eksplisit. Hanya field yang dikirim yang masuk
 * `UPDATE`, sehingga `organizer_id`, `status`, dan `current_registered` tidak
 * pernah berasal dari body.
 */
export function toEventColumns(patch: UpdateEventRequest): Partial<NewEvent> {
  const columns: Partial<NewEvent> = {};

  if (patch.title !== undefined) {
    columns.title = patch.title;
  }
  if (patch.category !== undefined) {
    columns.category = patch.category ?? null;
  }
  if (patch.location !== undefined) {
    columns.location = patch.location ?? null;
  }
  if (patch.description !== undefined) {
    columns.description = patch.description ?? null;
  }
  if (patch.posterKey !== undefined) {
    columns.posterKey = patch.posterKey ?? null;
  }
  if (patch.eventDate !== undefined) {
    columns.eventDate = patch.eventDate ?? null;
  }
  if (patch.registrationDeadline !== undefined) {
    columns.registrationDeadline = patch.registrationDeadline ?? null;
  }
  if (patch.maxQuota !== undefined) {
    columns.maxQuota = patch.maxQuota ?? null;
  }
  if (patch.requiresSelection !== undefined) {
    columns.requiresSelection = patch.requiresSelection;
  }
  if (patch.dynamicFormSchema !== undefined) {
    columns.dynamicFormSchema = patch.dynamicFormSchema;
  }

  return columns;
}
