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

/**
 * Pengiriman email: SMTP (Mailpit saat pengembangan) atau Resend (produksi,
 * K-2). SMTP memakai Nodemailer; Resend memakai HTTP API agar tidak menambah
 * dependensi SDK.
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
}
