import { Module } from "@nestjs/common";
import { DbModule } from "./common/db/db.module.js";
import { EmailDeliveryModule } from "./common/email/email-delivery.module.js";
import { AppConfigModule } from "./config/config.module.js";
import { JobsModule } from "./jobs/jobs.module.js";

/**
 * Modul akar proses worker: tanpa HTTP, guard, atau controller. Hanya
 * konfigurasi, koneksi database, layanan pengiriman email, dan pekerjaan
 * terjadwal.
 */
@Module({
  imports: [AppConfigModule, DbModule, EmailDeliveryModule, JobsModule],
})
export class WorkerModule {}
