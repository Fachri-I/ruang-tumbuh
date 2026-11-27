import "reflect-metadata";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Queue, Worker } from "bullmq";
import * as dotenv from "dotenv";
import { EmailDeliveryService } from "./common/email/email-delivery.service.js";
import {
  createQueueConnection,
  createWorkerConnection,
  EMAIL_QUEUE_NAME,
  type EmailJobData,
} from "./common/email/email.types.js";
import { validateEnv } from "./config/env.schema.js";
import {
  JOB_SCHEDULES,
  MAINTENANCE_QUEUE_NAME,
  MAINTENANCE_TIMEZONE,
  type MaintenanceJobData,
} from "./jobs/job.types.js";
import { PurgeOrphanUploadsJob } from "./jobs/purge-orphan-uploads.job.js";
import { PurgeTokensJob } from "./jobs/purge-tokens.job.js";
import { PurgeVerificationDocumentsJob } from "./jobs/purge-verification-documents.job.js";
import { ReconcileQuotaJob } from "./jobs/reconcile-quota.job.js";
import { registerJobSchedulers } from "./jobs/schedule.js";
import { ScrubFormResponsesJob } from "./jobs/scrub-form-responses.job.js";
import { WorkerModule } from "./worker.module.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const env = validateEnv(process.env);
const logger = new Logger("EmailWorker");

/** Concurrency worker sesuai BACKEND 8.1. */
export const EMAIL_WORKER_CONCURRENCY = 10;

/** Waktu acuan job; `triggeredAt` hanya dipakai uji/manual. */
function jobNow(data: MaintenanceJobData): Date {
  return data.triggeredAt ? new Date(data.triggeredAt) : new Date();
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    logger: ["error", "warn", "log"],
  });

  const delivery = app.get(EmailDeliveryService);

  const worker = new Worker<EmailJobData>(
    EMAIL_QUEUE_NAME,
    async (job) => delivery.deliver(job.data),
    {
      connection: createWorkerConnection(),
      concurrency: EMAIL_WORKER_CONCURRENCY,
    },
  );

  worker.on("completed", (job) => {
    logger.log(
      `[email_job_completed] id=${job.id} template=${job.data.template}`,
    );
  });

  worker.on("failed", (job, error) => {
    logger.error(
      `[email_job_failed] id=${job?.id} template=${job?.data.template} attempts=${job?.attemptsMade} error=${error.message}`,
    );
  });

  worker.on("error", (error) => {
    logger.error(`[email_worker_error] ${error.message}`);
  });

  logger.log(
    `Worker email aktif (antrean=${EMAIL_QUEUE_NAME}, concurrency=${EMAIL_WORKER_CONCURRENCY}, node=${env.NODE_ENV}).`,
  );

  const purgeTokens = app.get(PurgeTokensJob);
  const purgeOrphanUploads = app.get(PurgeOrphanUploadsJob);
  const reconcileQuota = app.get(ReconcileQuotaJob);
  const purgeVerificationDocuments = app.get(PurgeVerificationDocumentsJob);
  const scrubFormResponses = app.get(ScrubFormResponsesJob);

  const maintenanceQueue = new Queue<MaintenanceJobData>(
    MAINTENANCE_QUEUE_NAME,
    { connection: createQueueConnection() },
  );

  if (env.JOBS_ENABLED) {
    await registerJobSchedulers(maintenanceQueue);
    logger.log(
      `Jadwal maintenance terdaftar: ${JOB_SCHEDULES.map(
        (schedule) => `${schedule.name}@${schedule.pattern}`,
      ).join(", ")} (${MAINTENANCE_TIMEZONE}).`,
    );
  } else {
    logger.log("JOBS_ENABLED=false; jadwal maintenance tidak didaftarkan.");
  }

  const maintenanceWorker = new Worker<MaintenanceJobData>(
    MAINTENANCE_QUEUE_NAME,
    async (job) => {
      const now = jobNow(job.data);

      switch (job.name) {
        case "purge-tokens":
          return purgeTokens.run(now);
        case "purge-orphan-uploads":
          return purgeOrphanUploads.run(now);
        case "reconcile-quota":
          return reconcileQuota.run();
        case "purge-verification-documents":
          return purgeVerificationDocuments.run(now);
        case "scrub-form-responses":
          return scrubFormResponses.run(now);
        default:
          throw new Error(`Job maintenance tidak dikenal: ${job.name}`);
      }
    },
    {
      connection: createWorkerConnection(),
      concurrency: 1,
    },
  );

  maintenanceWorker.on("completed", (job) => {
    logger.log(
      `[maintenance_job_completed] name=${job.name} result=${JSON.stringify(
        job.returnvalue ?? null,
      )}`,
    );
  });

  maintenanceWorker.on("failed", (job, error) => {
    logger.error(
      `[maintenance_job_failed] name=${job?.name} attempts=${job?.attemptsMade} error=${error.message}`,
    );
  });

  maintenanceWorker.on("error", (error) => {
    logger.error(`[maintenance_worker_error] ${error.message}`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.log(`Menerima ${signal}; menutup worker setelah job berjalan.`);

    // `worker.close()` menunggu job yang sedang berjalan selesai.
    await maintenanceWorker.close();
    await worker.close();
    await maintenanceQueue.close();
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((error) => {
  console.error("FATAL: Worker email gagal start:", error);
  process.exit(1);
});
