import { HttpStatus } from "@nestjs/common";
import { DomainError } from "./domain-error.js";

/**
 * Bentuk minimal galat PostgreSQL/node-postgres yang dipakai pemetaan.
 */
export interface PgErrorLike {
  code: string;
  constraint?: string;
  detail?: string;
  message?: string;
}

const PG_CODE_PATTERN = /^[0-9A-Z]{5}$/;

export function isPgError(error: unknown): error is PgErrorLike {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const candidate = error as { code?: unknown };
  return (
    typeof candidate.code === "string" && PG_CODE_PATTERN.test(candidate.code)
  );
}

/**
 * Drizzle membungkus galat driver pada `cause`. Telusuri rantai penyebab agar
 * pemetaan tetap bekerja untuk galat yang dibungkus.
 */
export function findPgError(error: unknown, maxDepth = 5): PgErrorLike | null {
  let current: unknown = error;

  for (let depth = 0; depth <= maxDepth; depth++) {
    if (isPgError(current)) {
      return current;
    }

    if (typeof current === "object" && current !== null && "cause" in current) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }

    break;
  }

  return null;
}

/**
 * `40P01` deadlock detected dan `40001` serialization failure aman diulang.
 */
export function isRetryablePgError(error: unknown): boolean {
  const pgError = findPgError(error);
  return pgError?.code === "40P01" || pgError?.code === "40001";
}

const EMAIL_TAKEN_MESSAGE = "Email sudah terdaftar.";

const CONSTRAINT_HANDLERS: Record<string, () => DomainError> = {
  uq_students_email: () =>
    new DomainError("EMAIL_TAKEN", HttpStatus.CONFLICT, EMAIL_TAKEN_MESSAGE, [
      { field: "email", message: EMAIL_TAKEN_MESSAGE },
    ]),
  uq_organizations_email: () =>
    new DomainError("EMAIL_TAKEN", HttpStatus.CONFLICT, EMAIL_TAKEN_MESSAGE, [
      { field: "email", message: EMAIL_TAKEN_MESSAGE },
    ]),
  uq_admins_email: () =>
    new DomainError("EMAIL_TAKEN", HttpStatus.CONFLICT, EMAIL_TAKEN_MESSAGE, [
      { field: "email", message: EMAIL_TAKEN_MESSAGE },
    ]),
  uq_registration: () =>
    new DomainError(
      "ALREADY_REGISTERED",
      HttpStatus.CONFLICT,
      "Anda sudah terdaftar pada acara ini.",
    ),
  uq_orgver_one_pending: () =>
    new DomainError(
      "VERIFICATION_ALREADY_PENDING",
      HttpStatus.CONFLICT,
      "Masih ada pengajuan verifikasi yang menunggu tinjauan.",
    ),
  chk_quota: () =>
    new DomainError(
      "QUOTA_FULL",
      HttpStatus.CONFLICT,
      "Kuota acara sudah penuh.",
    ),
  chk_complete: () =>
    new DomainError(
      "VALIDATION_FAILED",
      HttpStatus.UNPROCESSABLE_ENTITY,
      "Validasi data permintaan gagal",
      [
        {
          field: "event",
          code: "EVENT_INCOMPLETE",
          message: "Data acara belum lengkap untuk diterbitkan.",
        },
      ],
    ),
  chk_dates: () =>
    new DomainError(
      "VALIDATION_FAILED",
      HttpStatus.UNPROCESSABLE_ENTITY,
      "Validasi data permintaan gagal",
      [
        {
          field: "registrationDeadline",
          code: "DEADLINE_AFTER_EVENT",
          message: "Batas pendaftaran tidak boleh melewati tanggal acara.",
        },
      ],
    ),
  trg_events_lock_selection: () =>
    new DomainError(
      "FIELD_LOCKED",
      HttpStatus.CONFLICT,
      "Pilihan seleksi tidak dapat diubah setelah acara terbit.",
    ),
  chk_draft_delete: () =>
    new DomainError(
      "EVENT_NOT_DELETABLE",
      HttpStatus.CONFLICT,
      "Hanya draf yang dapat dihapus. Acara yang sudah terbit hanya dapat dibatalkan.",
    ),
};

/**
 * Memetakan galat constraint PostgreSQL ke `DomainError` sesuai daftar
 * `BACKEND` 4.1. Constraint yang tidak dikenal mengembalikan `null` agar
 * pemanggil memperlakukannya sebagai galat server.
 */
export function mapPgError(error: unknown): DomainError | null {
  const pgError = findPgError(error);

  if (!pgError) {
    return null;
  }

  if (pgError.code !== "23505" && pgError.code !== "23514") {
    return null;
  }

  const constraint = pgError.constraint;
  if (!constraint) {
    return null;
  }

  const handler = CONSTRAINT_HANDLERS[constraint];
  return handler ? handler() : null;
}
