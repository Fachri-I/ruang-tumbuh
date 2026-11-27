import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Queue } from "bullmq";
import {
  buildEmailJobId,
  EMAIL_ENQUEUE_TIMEOUT_MS,
  EMAIL_JOB_OPTIONS,
  EMAIL_QUEUE,
  type EmailAccountType,
  type EmailJobData,
  type RegistrationEmailTemplate,
  type VerificationEmailTemplate,
} from "./email.types.js";

/** Penerima email pembatalan acara: satu baris per pendaftar. */
export interface EventCancellationRecipient {
  registrationId: string;
  studentId: string;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Waktu enqueue email melebihi ${ms} ms`));
    }, ms);
    timer.unref?.();

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Menyusun nama, `jobId`, dan isi job lalu menambahkannya ke antrean email.
 * Dipanggil hanya setelah transaksi bisnis commit. Kegagalan Redis dicatat
 * sebagai `email_enqueue_failed` dan tidak menggagalkan respons (BACKEND 8.3).
 */
@Injectable()
export class EmailProducer {
  private readonly logger = new Logger(EmailProducer.name);

  constructor(@Inject(EMAIL_QUEUE) private readonly queue: Queue<EmailJobData>) {}

  enqueueVerification(
    accountType: EmailAccountType,
    accountId: string,
    token: string,
  ): Promise<boolean> {
    return this.enqueue({
      template: "verify-email",
      accountType,
      accountId,
      token,
    });
  }

  enqueuePasswordReset(
    accountType: EmailAccountType,
    accountId: string,
    token: string,
  ): Promise<boolean> {
    return this.enqueue({
      template: "reset-password",
      accountType,
      accountId,
      token,
    });
  }

  enqueuePasswordChanged(
    accountType: EmailAccountType,
    accountId: string,
  ): Promise<boolean> {
    return this.enqueue({
      template: "password-changed",
      accountType,
      accountId,
    });
  }

  /**
   * Email pendaftaran (A-15, A-18). `occurredAt` berasal dari `updated_at`
   * baris pendaftaran sehingga daftar ulang dan pembatalan berikutnya tetap
   * menghasilkan job baru (BACKEND 8.1).
   */
  enqueueRegistration(
    template: RegistrationEmailTemplate,
    accountId: string,
    registrationId: string,
    occurredAt: number,
  ): Promise<boolean> {
    return this.enqueue({
      template,
      accountType: "STUDENT",
      accountId,
      registrationId,
      occurredAt,
    });
  }

  /**
   * Email hasil verifikasi organisasi (A-41). Dipanggil setelah transaksi
   * keputusan commit; catatan admin dan nama organisasi dibaca worker dari
   * database agar payload job tetap minimal (BACKEND 8.1).
   */
  enqueueVerificationDecision(
    template: VerificationEmailTemplate,
    organizationId: string,
    verificationId: string,
  ): Promise<boolean> {
    return this.enqueue({
      template,
      accountType: "ORGANIZER",
      accountId: organizationId,
      verificationId,
    });
  }

  /**
   * Email pembatalan acara (A-29) untuk semua pendaftar `PENDING` dan
   * `REGISTERED`. Satu `addBulk` menjaga latensi tetap rendah saat pendaftar
   * banyak; jumlah yang dikembalikan adalah job yang benar-benar masuk antrean
   * (`notifiedCount`).
   */
  async enqueueEventCancelledBulk(
    eventId: string,
    recipients: readonly EventCancellationRecipient[],
  ): Promise<number> {
    if (recipients.length === 0) {
      return 0;
    }

    try {
      const jobs = recipients.map((recipient) => {
        const data: EmailJobData = {
          template: "event-cancelled",
          accountType: "STUDENT",
          accountId: recipient.studentId,
          registrationId: recipient.registrationId,
          eventId,
        };

        return {
          name: data.template,
          data,
          opts: { ...EMAIL_JOB_OPTIONS, jobId: buildEmailJobId(data) },
        };
      });

      const added = await withTimeout(
        this.queue.addBulk(jobs),
        EMAIL_ENQUEUE_TIMEOUT_MS,
      );
      return added.length;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `[email_enqueue_failed] template=event-cancelled eventId=${eventId} jumlah=${recipients.length} error=${message}`,
      );
      return 0;
    }
  }

  private async enqueue(data: EmailJobData): Promise<boolean> {
    const jobId = buildEmailJobId(data);

    try {
      await withTimeout(
        this.queue.add(data.template, data, { ...EMAIL_JOB_OPTIONS, jobId }),
        EMAIL_ENQUEUE_TIMEOUT_MS,
      );
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `[email_enqueue_failed] template=${data.template} accountType=${data.accountType} accountId=${data.accountId} jobId=${jobId} error=${message}`,
      );
      return false;
    }
  }
}
