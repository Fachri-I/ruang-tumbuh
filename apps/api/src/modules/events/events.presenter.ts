import {
  deriveDisplayStatus,
  type DisplayEventStatus,
  type DynamicFormField,
  type EventCategory,
  type EventStatus,
} from "@ruang-tumbuh/shared";
import type {
  OrganizerEventRecord,
  PublicEventDetailRecord,
  PublicEventSummaryRecord,
} from "./events.repository.js";

/** Sumber `posterUrl`; `StorageService` memenuhi antarmuka ini. */
export interface PosterUrlSource {
  publicUrl(objectKey: string): string | null;
}

/** Objek kontrak `OrganizerEventListItem` (A-24, DESIGN_PLAN 3.8.3). */
export interface OrganizerEventListItemDto {
  id: string;
  title: string;
  category: EventCategory | null;
  posterUrl: string | null;
  requiresSelection: boolean;
  eventDate: string | null;
  registrationDeadline: string | null;
  maxQuota: number | null;
  currentRegistered: number;
  pendingCount: number;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  updatedAt: string;
}

/** Objek kontrak `OrganizerEvent` (A-25 sampai A-28). */
export interface OrganizerEventDto {
  id: string;
  title: string;
  category: EventCategory | null;
  posterUrl: string | null;
  posterKey: string | null;
  location: string | null;
  description: string | null;
  dynamicFormSchema: DynamicFormField[];
  cancellationReason?: string | null;
  publishedAt: string | null;
  eventDate: string | null;
  registrationDeadline: string | null;
  maxQuota: number | null;
  currentRegistered: number;
  pendingCount: number;
  hasRegistrations: boolean;
  requiresSelection: boolean;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  organizer: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

/** Objek kontrak `EventSummary` (A-11, DESIGN_PLAN 3.8.3). */
export interface PublicEventSummaryDto {
  id: string;
  title: string;
  category: EventCategory;
  posterUrl: string | null;
  location: string;
  eventDate: string;
  registrationDeadline: string;
  maxQuota: number;
  currentRegistered: number;
  requiresSelection: boolean;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  organizer: { id: string; name: string };
}

/** Objek kontrak `EventDetail` (A-12). */
export interface PublicEventDetailDto extends PublicEventSummaryDto {
  description: string;
  dynamicFormSchema: DynamicFormField[];
  cancellationReason?: string | null;
  publishedAt: string;
}

/**
 * `chk_complete` dan `chk_published_at` menjamin acara non-DRAFT memiliki
 * seluruh field wajib, dan A-11/A-12 hanya menampilkan `PUBLISHED` atau
 * `CANCELLED`. Tipe DTO publik karenanya non-null sesuai kontrak; helper ini
 * menggagalkan baris tak lengkap lebih awal alih-alih mengirim `null` yang
 * melanggar kontrak.
 */
function requireComplete<T>(value: T | null, field: string): T {
  if (value === null) {
    throw new Error(`Data acara publik tidak lengkap: ${field}`);
  }

  return value;
}

function posterUrlFor(
  record: { posterKey: string | null },
  storage: PosterUrlSource,
): string | null {
  return record.posterKey ? storage.publicUrl(record.posterKey) : null;
}

function displayStatusFor(record: {
  status: EventStatus;
  eventDate: Date | null;
  registrationDeadline: Date | null;
  maxQuota: number | null;
  currentRegistered: number;
}): DisplayEventStatus {
  return deriveDisplayStatus({
    status: record.status,
    eventDate: record.eventDate,
    registrationDeadline: record.registrationDeadline,
    maxQuota: record.maxQuota,
    currentRegistered: record.currentRegistered,
  });
}

export function toPublicEventSummaryDto(
  record: PublicEventSummaryRecord,
  storage: PosterUrlSource,
): PublicEventSummaryDto {
  return {
    id: record.id,
    title: record.title,
    category: requireComplete(record.category, "category"),
    posterUrl: posterUrlFor(record, storage),
    location: requireComplete(record.location, "location"),
    eventDate: requireComplete(
      record.eventDate?.toISOString() ?? null,
      "eventDate",
    ),
    registrationDeadline: requireComplete(
      record.registrationDeadline?.toISOString() ?? null,
      "registrationDeadline",
    ),
    maxQuota: requireComplete(record.maxQuota, "maxQuota"),
    currentRegistered: record.currentRegistered,
    requiresSelection: record.requiresSelection,
    status: record.status,
    displayStatus: displayStatusFor(record),
    organizer: { id: record.organizerId, name: record.organizerName },
  };
}

/**
 * `cancellationReason` hanya disertakan bila acara `CANCELLED` (A-12).
 * Tidak ada data personal pemanggil agar respons aman di-cache (S-23).
 */
export function toPublicEventDetailDto(
  record: PublicEventDetailRecord,
  storage: PosterUrlSource,
): PublicEventDetailDto {
  return {
    ...toPublicEventSummaryDto(record, storage),
    description: requireComplete(record.description, "description"),
    dynamicFormSchema: record.dynamicFormSchema,
    ...(record.status === "CANCELLED"
      ? { cancellationReason: record.cancellationReason }
      : {}),
    publishedAt: requireComplete(
      record.publishedAt?.toISOString() ?? null,
      "publishedAt",
    ),
  };
}

/**
 * Presenter eksplisit: `organizer_id`, `deleted_at`, dan kolom internal lain
 * tidak pernah ikut ke respons (S-11).
 */
export function toOrganizerEventListItemDto(
  record: OrganizerEventRecord,
  storage: PosterUrlSource,
): OrganizerEventListItemDto {
  return {
    id: record.id,
    title: record.title,
    category: record.category,
    posterUrl: posterUrlFor(record, storage),
    requiresSelection: record.requiresSelection,
    eventDate: record.eventDate?.toISOString() ?? null,
    registrationDeadline: record.registrationDeadline?.toISOString() ?? null,
    maxQuota: record.maxQuota,
    currentRegistered: record.currentRegistered,
    pendingCount: record.pendingCount,
    status: record.status,
    displayStatus: displayStatusFor(record),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toOrganizerEventDto(
  record: OrganizerEventRecord,
  storage: PosterUrlSource,
): OrganizerEventDto {
  return {
    id: record.id,
    title: record.title,
    category: record.category,
    posterUrl: posterUrlFor(record, storage),
    posterKey: record.posterKey,
    location: record.location,
    description: record.description,
    dynamicFormSchema: record.dynamicFormSchema,
    ...(record.status === "CANCELLED"
      ? { cancellationReason: record.cancellationReason }
      : {}),
    publishedAt: record.publishedAt?.toISOString() ?? null,
    eventDate: record.eventDate?.toISOString() ?? null,
    registrationDeadline: record.registrationDeadline?.toISOString() ?? null,
    maxQuota: record.maxQuota,
    currentRegistered: record.currentRegistered,
    pendingCount: record.pendingCount,
    hasRegistrations: record.hasRegistrations,
    requiresSelection: record.requiresSelection,
    status: record.status,
    displayStatus: displayStatusFor(record),
    organizer: { id: record.organizerId, name: record.organizerName },
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
