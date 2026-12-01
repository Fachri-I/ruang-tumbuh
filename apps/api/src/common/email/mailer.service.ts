import { Inject, Injectable, Logger } from "@nestjs/common";
import { createTransport, type Transporter } from "nodemailer";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

interface ResendResponse {
  id?: string;
}

interface BrevoResponse {
  messageId?: string;
}

/**
 * Memecah `EMAIL_FROM` menjadi nama dan alamat, mis.
 * `"Ruang Tumbuh <no-reply@contoh.id>"` atau `"no-reply@contoh.id"`.
 */
function parseSender(value: string): { name?: string; email: string } {
  const match = value.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match?.[2]) {
    const name = match[1]?.replace(/^"|"$/g, "").trim();
    return name ? { name, email: match[2].trim() } : { email: match[2].trim() };
  }

  return { email: value.trim() };
}

/**
 * Pengiriman email: SMTP (Mailpit saat pengembangan), Resend, atau Brevo.
 * Keduanya memakai HTTP API agar tidak bergantung pada port SMTP yang diblokir
 * penyedia hosting (Railway memblokir 25/465/587/2525 pada plan Free/Hobby).
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private transport: Transporter | null = null;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async send(message: OutgoingEmail): Promise<void> {
    if (this.config.emailProvider === "resend") {
      await this.sendWithResend(message);
      return;
    }

    if (this.config.emailProvider === "brevo") {
      await this.sendWithBrevo(message);
      return;
    }

    await this.sendWithSmtp(message);
  }

  private getTransport(): Transporter {
    if (!this.transport) {
      if (!this.config.smtpUrl) {
        throw new Error("SMTP_URL belum dikonfigurasi untuk EMAIL_PROVIDER=smtp.");
      }
      this.transport = createTransport(this.config.smtpUrl);
    }
    return this.transport;
  }

  private async sendWithSmtp(message: OutgoingEmail): Promise<void> {
    await this.getTransport().sendMail({
      from: this.config.emailFrom,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
  }

  private async sendWithResend(message: OutgoingEmail): Promise<void> {
    if (!this.config.resendApiKey) {
      throw new Error(
        "RESEND_API_KEY belum dikonfigurasi untuk EMAIL_PROVIDER=resend.",
      );
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.config.emailFrom,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `Resend menolak email (${response.status}): ${body.slice(0, 200)}`,
      );
    }

    const result = (await response.json().catch(() => ({}))) as ResendResponse;
    this.logger.debug(`[email_sent] resend id=${result.id ?? "unknown"}`);
  }

  /**
   * Brevo Transactional API v3 (HTTPS). Dipakai ketika hosting memblokir port
   * SMTP; pengirim tetap harus berstatus Verified di Brevo (Senders).
   */
  private async sendWithBrevo(message: OutgoingEmail): Promise<void> {
    if (!this.config.brevoApiKey) {
      throw new Error(
        "BREVO_API_KEY belum dikonfigurasi untuk EMAIL_PROVIDER=brevo.",
      );
    }

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": this.config.brevoApiKey,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: parseSender(this.config.emailFrom),
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new Error(
        `Brevo menolak email (${response.status}): ${body.slice(0, 200)}`,
      );
    }

    const result = (await response.json().catch(() => ({}))) as BrevoResponse;
    this.logger.debug(
      `[email_sent] brevo id=${result.messageId ?? "unknown"}`,
    );
  }
}
