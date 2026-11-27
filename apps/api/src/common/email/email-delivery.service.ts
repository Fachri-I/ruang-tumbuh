import { Inject, Injectable, Logger } from "@nestjs/common";
import { renderEmail } from "@ruang-tumbuh/email-templates";
import {
  eventRegistrations,
  events,
  organizationVerifications,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { and, eq, isNull } from "drizzle-orm";
import { DB, type DbConnection } from "../db/db.module.js";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";
import type { EmailJobData } from "./email.types.js";
import { MailerService } from "./mailer.service.js";

export type DeliveryOutcome = "sent" | "skipped";

interface Recipient {
  email: string;
  displayName: string;
}

interface RegistrationEmailContext {
  id: string;
  eventTitle: string;
  eventDate: Date | null;
  eventLocation: string | null;
  decisionNote: string | null;
  cancellationReason: string | null;
}

/**
 * Template yang membaca konteks baris pendaftaran + acara dari database.
 * `event-cancelled` (A-29) memakai konteks yang sama agar tautan tiket dan
 * rincian acara tetap tersedia bagi pendaftar.
 */
function needsRegistrationContext(template: string): boolean {
  return (
    template.startsWith("registration-") || template === "event-cancelled"
  );
}

interface VerificationEmailContext {
  notes: string | null;
}

/** Template hasil verifikasi (A-41) membaca catatan admin dari database. */
function needsVerificationContext(template: string): boolean {
  return template.startsWith("verification-");
}

function trimBaseUrl(webUrl: string): string {
  return webUrl.replace(/\/+$/, "");
}

/**
 * Memproses satu job email: membaca akun terbaru dari database (akun terhapus
 * dilewati), merender template, lalu mengirim. Dipanggil oleh worker BullMQ.
 */
@Injectable()
export class EmailDeliveryService {
  private readonly logger = new Logger(EmailDeliveryService.name);

  constructor(
    @Inject(DB) private readonly connection: DbConnection,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly mailer: MailerService,
  ) {}

  async deliver(data: EmailJobData): Promise<DeliveryOutcome> {
    const recipient = await this.loadRecipient(
      data.accountType,
      data.accountId,
    );

    if (!recipient) {
      this.logger.warn(
        `[email_skipped] accountType=${data.accountType} accountId=${data.accountId} alasan=akun_tidak_ada_atau_terhapus`,
      );
      return "skipped";
    }

    const registration = needsRegistrationContext(data.template)
      ? await this.loadRegistration(data)
      : null;

    if (needsRegistrationContext(data.template) && !registration) {
      this.logger.warn(
        `[email_skipped] template=${data.template} accountId=${data.accountId} registrationId=${data.registrationId ?? "-"} alasan=pendaftaran_tidak_ada`,
      );
      return "skipped";
    }

    const verification = needsVerificationContext(data.template)
      ? await this.loadVerification(data)
      : null;

    if (needsVerificationContext(data.template) && !verification) {
      this.logger.warn(
        `[email_skipped] template=${data.template} accountId=${data.accountId} verificationId=${data.verificationId ?? "-"} alasan=verifikasi_tidak_ada`,
      );
      return "skipped";
    }

    const rendered = renderEmail(data.template, {
      webUrl: this.config.webUrl,
      fullName: recipient.displayName,
      token: data.token,
      ...(registration
        ? {
            eventTitle: registration.eventTitle,
            eventDate: registration.eventDate?.toISOString(),
            eventLocation: registration.eventLocation ?? undefined,
            registrationUrl: `${trimBaseUrl(this.config.webUrl)}/student/registrations/${registration.id}`,
            decisionNote:
              data.template === "registration-rejected"
                ? (registration.decisionNote ?? undefined)
                : undefined,
            cancellationReason:
              data.template === "event-cancelled"
                ? (registration.cancellationReason ?? undefined)
                : undefined,
          }
        : {}),
      ...(verification
        ? { adminNotes: verification.notes ?? undefined }
        : {}),
    });

    await this.mailer.send({
      to: recipient.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    return "sent";
  }

  /**
   * Template pendaftaran membaca detail acara dari database agar payload job
   * tetap minimal (BACKEND 8.1). Kepemilikan `student_id` diperiksa ulang
   * sebagai pertahanan berlapis.
   */
  private async loadRegistration(
    data: EmailJobData,
  ): Promise<RegistrationEmailContext | null> {
    if (!data.registrationId) {
      throw new Error(
        `registrationId wajib ada untuk job ${data.template}.`,
      );
    }

    const [row] = await this.connection.db
      .select({
        id: eventRegistrations.id,
        eventTitle: events.title,
        eventDate: events.eventDate,
        eventLocation: events.location,
        decisionNote: eventRegistrations.decisionNote,
        cancellationReason: events.cancellationReason,
      })
      .from(eventRegistrations)
      .innerJoin(events, eq(eventRegistrations.eventId, events.id))
      .where(
        and(
          eq(eventRegistrations.id, data.registrationId),
          eq(eventRegistrations.studentId, data.accountId),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  /**
   * Catatan admin pada pengajuan verifikasi. Kepemilikan organisasi
   * (`organizations.id = accountId`) diperiksa ulang agar job yang salah tidak
   * membocorkan catatan ke organisasi lain.
   */
  private async loadVerification(
    data: EmailJobData,
  ): Promise<VerificationEmailContext | null> {
    if (!data.verificationId) {
      throw new Error(
        `verificationId wajib ada untuk job ${data.template}.`,
      );
    }

    const [row] = await this.connection.db
      .select({ notes: organizationVerifications.notes })
      .from(organizationVerifications)
      .innerJoin(
        organizations,
        eq(organizationVerifications.organizationId, organizations.id),
      )
      .where(
        and(
          eq(organizationVerifications.id, data.verificationId),
          eq(organizations.id, data.accountId),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  private async loadRecipient(
    accountType: EmailJobData["accountType"],
    accountId: string,
  ): Promise<Recipient | null> {
    if (accountType === "STUDENT") {
      const [row] = await this.connection.db
        .select({ email: students.email, fullName: students.fullName })
        .from(students)
        .where(and(eq(students.id, accountId), isNull(students.deletedAt)))
        .limit(1);

      return row ? { email: row.email, displayName: row.fullName } : null;
    }

    const [row] = await this.connection.db
      .select({ email: organizations.email, name: organizations.name })
      .from(organizations)
      .where(
        and(
          eq(organizations.id, accountId),
          isNull(organizations.deletedAt),
        ),
      )
      .limit(1);

    return row ? { email: row.email, displayName: row.name } : null;
  }
}
