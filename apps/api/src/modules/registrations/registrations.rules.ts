import { HttpStatus } from "@nestjs/common";
import {
  buildResponsesSchema,
  type DynamicFormField,
  type DynamicFormResponses,
  type EventStatus,
  type RegistrationStatus,
} from "@ruang-tumbuh/shared";
import { DomainError, type ErrorDetail } from "../../common/errors/domain-error.js";
import { mapZodIssue } from "../../common/validation/zod-issue.js";

const VALIDATION_MESSAGE = "Validasi data permintaan gagal";

const ACTIVE_STATUSES: readonly RegistrationStatus[] = [
  "PENDING",
  "REGISTERED",
  "ATTENDED",
];

export function eventCancelled(): DomainError {
  return new DomainError(
    "EVENT_CANCELLED",
    HttpStatus.CONFLICT,
    "Acara sudah dibatalkan penyelenggara.",
  );
}

export function registrationClosed(): DomainError {
  return new DomainError(
    "REGISTRATION_CLOSED",
    HttpStatus.CONFLICT,
    "Pendaftaran acara sudah ditutup.",
  );
}

export function alreadyRegistered(): DomainError {
  return new DomainError(
    "ALREADY_REGISTERED",
    HttpStatus.CONFLICT,
    "Anda sudah terdaftar pada acara ini.",
  );
}

export function registrationRejected(): DomainError {
  return new DomainError(
    "REGISTRATION_REJECTED",
    HttpStatus.CONFLICT,
    "Pendaftaran Anda pada acara ini pernah ditolak.",
  );
}

export function quotaFull(): DomainError {
  return new DomainError(
    "QUOTA_FULL",
    HttpStatus.CONFLICT,
    "Kuota acara sudah penuh.",
  );
}

export function registrationNotCancellable(): DomainError {
  return new DomainError(
    "REGISTRATION_NOT_CANCELLABLE",
    HttpStatus.CONFLICT,
    "Pendaftaran ini tidak dapat dibatalkan.",
  );
}

export function eventEnded(): DomainError {
  return new DomainError(
    "EVENT_ENDED",
    HttpStatus.CONFLICT,
    "Acara sudah berlangsung.",
  );
}

export function selectionNotEnabled(): DomainError {
  return new DomainError(
    "SELECTION_NOT_ENABLED",
    HttpStatus.CONFLICT,
    "Acara ini tidak memakai seleksi peserta.",
  );
}

export function registrationNotPending(): DomainError {
  return new DomainError(
    "REGISTRATION_NOT_PENDING",
    HttpStatus.CONFLICT,
    "Hanya pendaftaran berstatus menunggu yang dapat diproses.",
  );
}

/** `PENDING`, `REGISTERED`, dan `ATTENDED` aktif; `REJECTED` final (A-15). */
export function assertNotRegistered(
  status: RegistrationStatus | undefined,
): void {
  if (!status) {
    return;
  }

  if (ACTIVE_STATUSES.includes(status)) {
    throw alreadyRegistered();
  }

  if (status === "REJECTED") {
    throw registrationRejected();
  }
}

/**
 * Kuota diperiksa juga pada acara seleksi (D-15): `PENDING` tidak memakai
 * kuota, tetapi tidak ada kursi tersisa untuk diterima.
 */
export function assertQuotaAvailable(
  currentRegistered: number,
  maxQuota: number | null,
): void {
  if (maxQuota !== null && currentRegistered >= maxQuota) {
    throw quotaFull();
  }
}

/**
 * A-18: hanya `PENDING`/`REGISTERED` pada acara `PUBLISHED` yang belum
 * melewati `event_date`.
 */
export function assertCancellable(
  status: RegistrationStatus,
  eventStatus: EventStatus,
  eventDate: Date | null,
  now: Date,
): void {
  const cancellable =
    (status === "PENDING" || status === "REGISTERED") &&
    eventStatus === "PUBLISHED" &&
    eventDate !== null &&
    now < eventDate;

  if (!cancellable) {
    throw registrationNotCancellable();
  }
}

function prefixedField(field: string | undefined): string | undefined {
  if (!field) {
    return "dynamicFormResponses";
  }

  return `dynamicFormResponses.${field}`;
}

/**
 * Validasi jawaban form terhadap skema acara (W3-02). Jalur isu dari
 * `buildResponsesSchema` relatif; API menambahkan awalan
 * `dynamicFormResponses` (DESIGN_PLAN A-15).
 */
export function parseResponses(
  fields: DynamicFormField[],
  input: Record<string, unknown> | undefined,
): DynamicFormResponses {
  const result = buildResponsesSchema(fields).safeParse(input ?? {});

  if (!result.success) {
    const details: ErrorDetail[] = result.error.issues.map((issue) => {
      const detail = mapZodIssue(issue);
      return { ...detail, field: prefixedField(detail.field) };
    });

    throw new DomainError(
      "VALIDATION_FAILED",
      HttpStatus.UNPROCESSABLE_ENTITY,
      VALIDATION_MESSAGE,
      details,
    );
  }

  return result.data;
}

/** Status awal: acara seleksi menunggu keputusan, selain itu langsung terdaftar. */
export function initialRegistrationStatus(
  requiresSelection: boolean,
): RegistrationStatus {
  return requiresSelection ? "PENDING" : "REGISTERED";
}

/** `RT-` + 12 karakter heksadesimal pertama dari UUID (A-17). */
export function ticketCode(registrationId: string): string {
  return `RT-${registrationId.replaceAll("-", "").slice(0, 12).toUpperCase()}`;
}

export function ticketAvailable(
  status: RegistrationStatus,
  eventStatus: EventStatus,
): boolean {
  return (
    (status === "REGISTERED" || status === "ATTENDED") &&
    eventStatus !== "CANCELLED"
  );
}
