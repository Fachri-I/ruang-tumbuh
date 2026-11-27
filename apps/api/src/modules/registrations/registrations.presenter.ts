import {
  deriveDisplayStatus,
  type DisplayEventStatus,
  type DynamicFormField,
  type EventStatus,
  type RegistrationStatus,
  type StudentRegistrationFilter,
} from "@ruang-tumbuh/shared";
import {
  toPublicEventSummaryDto,
  type PosterUrlSource,
  type PublicEventSummaryDto,
} from "../events/events.presenter.js";
import { ticketAvailable, ticketCode } from "./registrations.rules.js";
import type {
  RegistrantEventRecord,
  RegistrantRecord,
  StudentProfileRecord,
  StudentRegistrationCounts,
  StudentRegistrationRecord,
} from "./registrations.repository.js";

/** `EventSummary` + `cancellationReason` (DESIGN_PLAN 3.8.3). */
export interface StudentRegistrationEventDto extends PublicEventSummaryDto {
  cancellationReason?: string | null;
}

/** Objek kontrak `StudentRegistration` (A-15, A-16, A-18). */
export interface StudentRegistrationDto {
  id: string;
  status: RegistrationStatus;
  registrationDate: string;
  cancelledAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, unknown>;
  event: StudentRegistrationEventDto;
}

/** A-17: `StudentRegistration` + data mahasiswa + tiket. */
export interface StudentRegistrationDetailDto extends StudentRegistrationDto {
  student: StudentProfileRecord;
  ticket: {
    code: string | null;
    available: boolean;
  };
}

export interface StudentRegistrationListMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  counts: StudentRegistrationCounts;
}

function toEventDto(
  record: StudentRegistrationRecord,
  storage: PosterUrlSource,
): StudentRegistrationEventDto {
  const summary = toPublicEventSummaryDto(record.event, storage);

  return {
    ...summary,
    ...(record.event.status === "CANCELLED"
      ? { cancellationReason: record.event.cancellationReason }
      : {}),
  };
}

export function toStudentRegistrationDto(
  record: StudentRegistrationRecord,
  storage: PosterUrlSource,
): StudentRegistrationDto {
  return {
    id: record.id,
    status: record.status,
    registrationDate: record.registrationDate.toISOString(),
    cancelledAt: record.cancelledAt?.toISOString() ?? null,
    decidedAt: record.decidedAt?.toISOString() ?? null,
    decisionNote: record.decisionNote,
    dynamicFormResponses: record.dynamicFormResponses,
    event: toEventDto(record, storage),
  };
}

/**
 * A-17: `ticket` selalu ada. `code` hanya diturunkan saat tiket berlaku;
 * nilainya tidak disimpan (DESIGN_PLAN A-17).
 */
export function toStudentRegistrationDetailDto(
  record: StudentRegistrationRecord,
  student: StudentProfileRecord,
  storage: PosterUrlSource,
): StudentRegistrationDetailDto {
  const available = ticketAvailable(record.status, record.event.status);

  return {
    ...toStudentRegistrationDto(record, storage),
    student,
    ticket: {
      code: available ? ticketCode(record.id) : null,
      available,
    },
  };
}

/** Total mengikuti filter aktif agar konsisten dengan paginasi (A-16). */
export function totalForFilter(
  counts: StudentRegistrationCounts,
  filter: StudentRegistrationFilter | undefined,
): number {
  return filter ? counts[filter] : counts.all;
}

/** Objek kontrak `Registrant` (A-31 sampai A-33, DESIGN_PLAN 3.8.3). */
export interface RegistrantDto {
  id: string;
  status: RegistrationStatus;
  registrationDate: string;
  cancelledAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, unknown>;
  student: {
    fullName: string;
    email: string;
    nim: string | null;
  };
}

/** Ringkasan acara pada `meta.event` A-31. */
export interface RegistrantEventDto {
  id: string;
  title: string;
  requiresSelection: boolean;
  maxQuota: number | null;
  currentRegistered: number;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  dynamicFormSchema: DynamicFormField[];
}

export interface RegistrantListMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  counts: StudentRegistrationCounts;
  event: RegistrantEventDto;
}

export function toRegistrantDto(record: RegistrantRecord): RegistrantDto {
  return {
    id: record.id,
    status: record.status,
    registrationDate: record.registrationDate.toISOString(),
    cancelledAt: record.cancelledAt?.toISOString() ?? null,
    decidedAt: record.decidedAt?.toISOString() ?? null,
    decisionNote: record.decisionNote,
    dynamicFormResponses: record.dynamicFormResponses,
    student: {
      fullName: record.student.fullName,
      email: record.student.email,
      nim: record.student.nim,
    },
  };
}

export function toRegistrantEventDto(
  record: RegistrantEventRecord,
): RegistrantEventDto {
  return {
    id: record.id,
    title: record.title,
    requiresSelection: record.requiresSelection,
    maxQuota: record.maxQuota,
    currentRegistered: record.currentRegistered,
    status: record.status,
    displayStatus: deriveDisplayStatus({
      status: record.status,
      eventDate: record.eventDate,
      registrationDeadline: record.registrationDeadline,
      maxQuota: record.maxQuota,
      currentRegistered: record.currentRegistered,
    }),
    dynamicFormSchema: record.dynamicFormSchema,
  };
}
