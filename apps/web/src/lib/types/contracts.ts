import type {
  DisplayEventStatus,
  DisplayVerificationState,
  DynamicFormField,
  EventCategory,
  EventStatus,
  PaginationMeta,
  RegistrationStatus,
} from "@ruang-tumbuh/shared";

/**
 * Tipe objek respons DESIGN_PLAN 3.8.3 yang dipakai komponen web.
 *
 * `packages/shared` memuat skema request/validasi; objek respons belum
 * memiliki skema Zod di sana, jadi bentuknya dideklarasikan sekali di sini
 * agar komponen tidak menduplikasi tipe. Tidak ada field di luar kontrak.
 */

export interface EventOrganizerSummary {
  id: string;
  name: string;
}

export interface EventSummary {
  id: string;
  title: string;
  category: EventCategory;
  /** `null` bila tidak ada poster; kartu memakai gradien kategori. */
  posterUrl: string | null;
  location: string;
  eventDate: string;
  registrationDeadline: string;
  maxQuota: number;
  currentRegistered: number;
  requiresSelection: boolean;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  organizer: EventOrganizerSummary;
}

/** `EventSummary` ditambah deskripsi Markdown, form dinamis, dan alasan batal. */
export interface EventDetail extends EventSummary {
  description: string;
  dynamicFormSchema: DynamicFormField[];
  publishedAt: string;
  cancellationReason?: string | null;
}

/**
 * Objek A-25 sampai A-28 (DESIGN_PLAN 3.8.3): `EventDetail` ditambah data
 * pengelolaan. Field yang belum diisi pada draf bernilai `null` (D-10).
 */
export interface OrganizerEvent {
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
  organizer: EventOrganizerSummary;
  createdAt: string;
  updatedAt: string;
}

/** Baris A-23/A-24 (DESIGN_PLAN 3.8.3): ringkasan acara penyelenggara. */
export interface OrganizerEventListItem {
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

/** Hitungan per tab P-12 pada `meta.counts` A-24. */
export interface OrganizerEventCounts {
  all: number;
  draft: number;
  open: number;
  closed: number;
  ended: number;
  cancelled: number;
}

/** Objek A-29: acara terbatalkan dan jumlah email yang diantrekan. */
export interface CancelEventResult {
  event: OrganizerEvent;
  notifiedCount: number;
}

/**
 * Profil penyelenggara A-19 (DESIGN_PLAN 3.8.3). Nama dan email hanya dapat
 * diubah admin (di luar cakupan MVP); `approvedAt` berasal dari pengajuan
 * `APPROVED` terakhir atau `null`.
 */
export interface OrganizerProfile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  emailVerifiedAt: string | null;
  verificationState: DisplayVerificationState;
  approvedAt: string | null;
}

/** Empat hitungan kartu P-19 pada `counts` A-23. */
export interface OrganizerDashboardCounts {
  totalEvents: number;
  openEvents: number;
  totalRegistered: number;
  pendingSelection: number;
}

/** Objek A-23: ringkasan dasbor penyelenggara. */
export interface OrganizerDashboard {
  counts: OrganizerDashboardCounts;
  recentEvents: OrganizerEventListItem[];
}

export interface StudentRegistration {
  id: string;
  status: RegistrationStatus;
  registrationDate: string;
  cancelledAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, string | number | boolean | null>;
  event: EventSummary & { cancellationReason?: string | null };
}

/** Objek `Registrant` A-31: pendaftaran dilihat dari sisi penyelenggara. */
export interface Registrant {
  id: string;
  status: RegistrationStatus;
  registrationDate: string;
  cancelledAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, string | number | boolean | null>;
  student: { fullName: string; email: string; nim: string | null };
}

/** Jumlah pendaftar per tab P-14 pada `meta.counts` A-31. */
export interface RegistrantCounts {
  all: number;
  PENDING: number;
  REGISTERED: number;
  REJECTED: number;
  CANCELLED: number;
}

/** `meta.event` A-31: data acara yang dibutuhkan P-14. */
export interface RegistrantEventMeta {
  id: string;
  title: string;
  requiresSelection: boolean;
  maxQuota: number | null;
  currentRegistered: number;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  dynamicFormSchema: DynamicFormField[];
}

/** Jumlah pendaftaran per tab P-08 pada `meta.counts` A-16. */
export interface RegistrationCounts {
  all: number;
  PENDING: number;
  REGISTERED: number;
  REJECTED: number;
  CANCELLED: number;
}

/** Tiket A-17: `code` hanya terisi bila tiket berlaku. */
export interface RegistrationTicket {
  code: string | null;
  available: boolean;
}

/** Objek A-17: pendaftaran ditambah data peserta dan status tiket. */
export interface TicketDetail extends StudentRegistration {
  student: { fullName: string; nim: string | null };
  ticket: RegistrationTicket;
}

/** Profil mahasiswa A-13/A-14 (DESIGN_PLAN 3.8.3). */
export interface StudentProfile {
  id: string;
  email: string;
  fullName: string;
  nim: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
}

/** Status pengajuan verifikasi organisasi (DESIGN_PLAN 3.8.3). */
export type VerificationSubmissionStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";

/** `VerificationSubmission.documents` (tanpa `document_key` maupun URL). */
export interface VerificationDocument {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  /** D-21: objek sudah dihapus sesuai retensi; metadata tetap tampil. */
  purged?: boolean;
}

/** Objek `VerificationSubmission` (A-20, A-21). */
export interface VerificationSubmission {
  id: string;
  status: VerificationSubmissionStatus;
  notes: string | null;
  createdAt: string;
  reviewedAt: string | null;
  documents: VerificationDocument[];
}

/** Batas unggah dari A-20; nilai server dipakai sebagai acuan. */
export interface VerificationLimits {
  maxFiles: number;
  maxFileSizeBytes: number;
  allowedMimeTypes: string[];
}

/** Objek A-20: status, pengajuan terbaru, riwayat, dan batas unggah. */
export interface OrganizerVerification {
  verificationState: DisplayVerificationState;
  emailVerified: boolean;
  canSubmit: boolean;
  current: VerificationSubmission | null;
  history: VerificationSubmission[];
  limits: VerificationLimits;
}

/** Objek A-22: presigned `PUT` satu berkas. */
export interface PresignedUpload {
  objectKey: string;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
}

/**
 * Ringkasan organisasi pada baris A-38 dan detail A-39. Detail menambah
 * `emailDomain`, `domainAutoValidated`, dan tanggal akun.
 */
export interface AdminVerificationOrganizationSummary {
  id: string;
  name: string;
  email: string;
}

export interface AdminVerificationOrganization extends AdminVerificationOrganizationSummary {
  emailDomain: string;
  /** Domain berakhiran `ac.id` (PRD 5.5). */
  domainAutoValidated: boolean;
  createdAt: string;
  emailVerifiedAt: string | null;
}

/** Baris A-38; satuan daftar adalah pengajuan, bukan organisasi. */
export interface AdminVerificationQueueItem {
  id: string;
  status: VerificationSubmissionStatus;
  createdAt: string;
  reviewedAt: string | null;
  documentCount: number;
  /** `PENDING` lebih dari 2 hari kerja (D-18). */
  isOverdue: boolean;
  organization: AdminVerificationOrganizationSummary;
}

/** Empat hitungan tab P-15 pada `meta.counts` A-38. */
export interface AdminVerificationCounts {
  PENDING: number;
  NEED_MORE_DOCS: number;
  APPROVED: number;
  REJECTED: number;
}

/** `meta` A-38: paginasi, hitungan tab, dan jumlah pengajuan terlambat. */
export interface AdminVerificationQueueMeta extends PaginationMeta {
  counts: AdminVerificationCounts;
  overdueCount: number;
}

/** Objek A-39: pengajuan + peninjau + organisasi + riwayat pengajuan lain. */
export interface AdminVerificationDetail extends VerificationSubmission {
  reviewedBy: { id: string; fullName: string } | null;
  organization: AdminVerificationOrganization;
  history: VerificationSubmission[];
}

/** Objek A-40: presigned GET 120 detik untuk pratinjau berkas. */
export interface AdminPreviewUrl {
  url: string;
  expiresAt: string;
  mimeType: string;
  originalFilename: string;
}

/** Objek A-42: deret harian lengkap dan empat angka ringkasan. */
export interface DailySignups {
  range: { from: string; to: string; timezone: string };
  series: Array<{ date: string; students: number; organizers: number }>;
  totals: {
    newStudents: number;
    newOrganizers: number;
    totalStudents: number;
    pendingVerifications: number;
  };
  /** Data periode sebelumnya untuk perhitungan trend (opsional, untuk backward compat). */
  previousTotals?: {
    newStudents: number;
    newOrganizers: number;
  };
}

/** Meta paginasi amplop `{ data, meta }` (DESIGN_PLAN 3.8.1). */
export type PageMeta = PaginationMeta;

/** Status verifikasi tampilan: `NOT_SUBMITTED` dipakai bila belum ada pengajuan. */
export type VerificationState = DisplayVerificationState;
