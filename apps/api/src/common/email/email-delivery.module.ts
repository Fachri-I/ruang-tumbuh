import { Module } from "@nestjs/common";
import { EmailDeliveryService } from "./email-delivery.service.js";
import { MailerService } from "./mailer.service.js";

/** Sisi konsumen: dipakai oleh `worker.ts`, bukan oleh proses HTTP. */
@Module({
  providers: [MailerService, EmailDeliveryService],
  exports: [MailerService, EmailDeliveryService],
})
export class EmailDeliveryModule {}
