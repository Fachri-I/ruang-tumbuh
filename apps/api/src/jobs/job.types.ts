import type { JobsOptions } from "bullmq";

/**
 * Antrean BullMQ untuk pekerjaan terjadwal (BACKEND 8.4). Dipisahkan dari
 * antrean `email` agar pembersihan harian tidak berebut concurrency dengan
 * pengiriman email transaksional.
 */
export const MAINTENANCE_QUEUE_NAME = "maintenance";

export const MAINTENANCE_JOB_NAMES = [
  "purge-tokens",
  "purge-orphan-uploads",
  "reconcile-quota",
  "purge-verification-documents",
  "scrub-form-responses",
] as const;

export type MaintenanceJobName = (typeof MAINTENANCE_JOB_NAMES)[number];

/**
 * Isi job sengaja kosong. Waktu acuan diisi saat job dijalankan (bukan saat
 * diantrekan) supaya hasil selalu memakai `now` terbaru dan uji dapat
 * menyuntikkan waktu sendiri.
 */
export interface MaintenanceJobData {
  /** ISO-8601; hanya dipakai uji/manual untuk menyuntikkan `now`. */
  triggeredAt?: string;
}

/** Retry lebih longgar dari email: kegagalan pembersihan bukan kegagalan bisnis. */
export const MAINTENANCE_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: { type: "exponential", delay: 30_000 },
  removeOnComplete: { age: 7 * 24 * 60 * 60, count: 50 },
  removeOnFail: { age: 30 * 24 * 60 * 60 },
};

/** Zona waktu jadwal; WIB dipakai konsisten dengan `overdueCutoff` (D-18). */
export const MAINTENANCE_TIMEZONE = "Asia/Jakarta";

export interface JobSchedule {
  /** ID scheduler stabil agar `upsertJobScheduler` idempoten. */
  id: string;
  name: MaintenanceJobName;
  /** Ekspresi cron 5 bagian, waktu lokal `MAINTENANCE_TIMEZONE`. */
  pattern: string;
}

/**
 * Jadwal harian yang saling berjarak agar tidak berjalan bersamaan.
 * `purge-tokens` 02.00, `purge-orphan-uploads` 03.00, `reconcile-quota` 04.00,
 * `purge-verification-documents` 05.00, `scrub-form-responses` 05.30 WIB.
 */
export const JOB_SCHEDULES: readonly JobSchedule[] = [
  {
    id: "purge-tokens-daily",
    name: "purge-tokens",
    pattern: "0 2 * * *",
  },
  {
    id: "purge-orphan-uploads-daily",
    name: "purge-orphan-uploads",
    pattern: "0 3 * * *",
  },
  {
    id: "reconcile-quota-daily",
    name: "reconcile-quota",
    pattern: "0 4 * * *",
  },
  {
    id: "purge-verification-documents-daily",
    name: "purge-verification-documents",
    pattern: "0 5 * * *",
  },
  {
    id: "scrub-form-responses-daily",
    name: "scrub-form-responses",
    pattern: "30 5 * * *",
  },
];

/** Batas retensi token setelah kedaluwarsa/terpakai (security Bagian 6). */
export const TOKEN_RETENTION_DAYS = 7;

/** Objek unggahan yang lebih tua dari ini boleh dibersihkan (BACKEND 8.4). */
export const ORPHAN_UPLOAD_MIN_AGE_HOURS = 24;

/** Prefix key storage yang dipindai job pembersihan (BACKEND 9.1). */
export const POSTER_OBJECT_PREFIX = "posters/";
export const LEGAL_DOCUMENT_OBJECT_PREFIX = "legal-documents/";

/**
 * Retensi dokumen verifikasi (security Bagian 6, D-21). Objek dihapus,
 * baris tetap dan ditandai `purged_at`.
 */
export const REJECTED_DOCUMENT_RETENTION_DAYS = 90;
/** "12 bulan" pada D-21 dihitung 365 hari agar batas deterministik. */
export const APPROVED_DOCUMENT_RETENTION_DAYS = 365;
/** Organisasi terhapus lunak: objek dihapus 30 hari setelah `deleted_at`. */
export const DELETED_ORGANIZATION_DOCUMENT_RETENTION_DAYS = 30;

/** Jawaban form dinamis dikosongkan 365 hari setelah `events.event_date` (D-22). */
export const FORM_RESPONSE_RETENTION_DAYS = 365;
