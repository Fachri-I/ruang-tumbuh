import { createHash } from "node:crypto";
import type { JobsOptions, RedisOptions } from "bullmq";

/** Nama antrean BullMQ untuk email transaksional (BACKEND 8.1). */
export const EMAIL_QUEUE_NAME = "email";

/** Token DI untuk instance `Queue` (sisi HTTP). */
export const EMAIL_QUEUE = Symbol("EMAIL_QUEUE");

/**
 * Template yang sudah diimplementasikan. Nama template mengikuti `3.8.6` dan
 * `packages/email-templates`.
 */
export const EMAIL_JOB_TEMPLATES = [
  "verify-email",
  "reset-password",
  "password-changed",
  "verification-approved",
  "verification-rejected",
  "verification-need-more-docs",
  "registration-confirmed",
  "registration-submitted",
  "registration-accepted",
  "registration-rejected",
  "registration-cancelled",
  "event-cancelled",
] as const;

export type EmailJobTemplate = (typeof EMAIL_JOB_TEMPLATES)[number];

export const VERIFICATION_EMAIL_TEMPLATES = [
  "verification-approved",
  "verification-rejected",
  "verification-need-more-docs",
] as const;

export type VerificationEmailTemplate =
  (typeof VERIFICATION_EMAIL_TEMPLATES)[number];

export const REGISTRATION_EMAIL_TEMPLATES = [
  "registration-confirmed",
  "registration-submitted",
  "registration-accepted",
  "registration-rejected",
  "registration-cancelled",
] as const;

export type RegistrationEmailTemplate =
  (typeof REGISTRATION_EMAIL_TEMPLATES)[number];

export type EmailAccountType = "STUDENT" | "ORGANIZER";

/**
 * Isi job sengaja minimal: jenis akun, ID akun, dan token bila template
 * memuat tautan. Alamat email dan nama akun dibaca dari database saat job
 * diproses agar data pribadi tidak tersimpan lama di Redis (BACKEND 8.1).
 *
 * Token mentah diperlukan untuk membangun tautan sekali pakai; database hanya
 * menyimpan hash SHA-256 sehingga token tidak dapat dibaca ulang saat proses.
 * Template pendaftaran memakai `registrationId`; detail acara dibaca dari
 * database oleh worker. Template `event-cancelled` memakai `eventId` dan
 * `registrationId` untuk `jobId` idempoten per pendaftar.
 */
export interface EmailJobData {
  template: EmailJobTemplate;
  accountType: EmailAccountType;
  accountId: string;
  token?: string;
  registrationId?: string;
  eventId?: string;
  /** Pengajuan verifikasi untuk email hasil A-41. */
  verificationId?: string;
  /** Epoch detik `updated_at` pendaftaran untuk `jobId` idempoten. */
  occurredAt?: number;
}

/** Retry dan retensi sesuai BACKEND 8.1 (5 percobaan, backoff 10 detik). */
export const EMAIL_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: "exponential", delay: 10_000 },
  removeOnComplete: { age: 24 * 60 * 60, count: 10_000 },
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

/** Batas waktu enqueue agar Redis yang mati tidak menahan respons HTTP. */
export const EMAIL_ENQUEUE_TIMEOUT_MS = 1_500;

function tokenHash8(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex").slice(0, 8);
}

/**
 * `jobId` deterministik agar job yang sama tidak diantrekan dua kali.
 *
 * BACKEND 8.1 menulis format `verify:<accountId>:<hash8>`, tetapi BullMQ
 * menolak `:` pada `jobId` kustom (karakter itu dipakai untuk key internal).
 * Karena itu pemisah memakai `-`; semantik idempotensinya tetap sama.
 */
export function buildEmailJobId(data: EmailJobData): string {
  if (data.template === "verify-email" || data.template === "reset-password") {
    if (!data.token) {
      throw new Error(`Token wajib ada untuk job ${data.template}.`);
    }
    const prefix = data.template === "verify-email" ? "verify" : "reset";
    return `${prefix}-${data.accountId}-${tokenHash8(data.token)}`;
  }

  if (data.template.startsWith("verification-")) {
    if (!data.verificationId) {
      throw new Error(
        `verificationId wajib ada untuk job ${data.template}.`,
      );
    }

    const decision =
      data.template === "verification-approved"
        ? "approved"
        : data.template === "verification-rejected"
          ? "rejected"
          : "need-more-docs";
    return `verification-${decision}-${data.verificationId}`;
  }

  if (data.template === "event-cancelled") {
    if (!data.eventId || !data.registrationId) {
      throw new Error(
        `eventId dan registrationId wajib ada untuk job ${data.template}.`,
      );
    }
    return `event-cancelled-${data.eventId}-${data.registrationId}`;
  }

  if (data.template.startsWith("registration-")) {
    if (!data.registrationId || data.occurredAt === undefined) {
      throw new Error(
        `registrationId dan occurredAt wajib ada untuk job ${data.template}.`,
      );
    }
    const kind =
      data.template === "registration-confirmed"
        ? "confirmed"
        : data.template === "registration-submitted"
          ? "submitted"
          : data.template === "registration-accepted"
            ? "accepted"
            : data.template === "registration-rejected"
              ? "rejected"
              : "cancelled";
    return `reg-${data.registrationId}-${kind}-${data.occurredAt}`;
  }

  // Email perubahan kata sandi tidak memuat token; detik dipakai agar dua
  // perubahan pada waktu berbeda tetap mengirim pemberitahuan.
  return `password-changed-${data.accountId}-${Math.floor(Date.now() / 1000)}`;
}

function parseRedisUrl(url: string): RedisOptions {
  const parsed = new URL(url);
  const db = parsed.pathname.replace(/^\//, "");

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    username: parsed.username || undefined,
    password: parsed.password || undefined,
    db: db ? Number(db) : 0,
    // Dual-stack IPv4/IPv6 untuk hostname internal Railway (`*.railway.internal`).
    family: 0,
    tls: parsed.protocol === "rediss:" ? {} : undefined,
  };
}

/**
 * Koneksi Queue: gagal cepat saat Redis mati agar `afterCommit` tidak
 * menggantung (respons bisnis tidak boleh menunggu Redis, BACKEND 8.3).
 */
export function createQueueConnection(): RedisOptions {
  return {
    ...parseRedisUrl(process.env.REDIS_URL ?? "redis://localhost:6379"),
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  };
}

/** Koneksi Worker wajib `maxRetriesPerRequest: null` (syarat BullMQ). */
export function createWorkerConnection(): RedisOptions {
  return {
    ...parseRedisUrl(process.env.REDIS_URL ?? "redis://localhost:6379"),
    maxRetriesPerRequest: null,
  };
}
