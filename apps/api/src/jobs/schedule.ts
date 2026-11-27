import type { JobsOptions } from "bullmq";
import {
  JOB_SCHEDULES,
  MAINTENANCE_JOB_OPTIONS,
  MAINTENANCE_TIMEZONE,
  type MaintenanceJobData,
} from "./job.types.js";

/**
 * Bagian `Queue` yang dipakai pendaftaran jadwal. Antarmuka sempit ini membuat
 * pendaftaran dapat diuji tanpa Redis.
 */
export interface JobSchedulerQueue {
  upsertJobScheduler(
    schedulerId: string,
    repeatOpts: { pattern: string; tz?: string },
    jobTemplate: {
      name: string;
      data?: MaintenanceJobData;
      opts?: JobsOptions;
    },
  ): Promise<unknown>;
}

/**
 * Daftarkan tiga job harian (BACKEND 8.4) dengan ID stabil sehingga
 * pemanggilan berulang saat worker restart tidak menggandakan jadwal.
 */
export async function registerJobSchedulers(
  queue: JobSchedulerQueue,
): Promise<void> {
  for (const schedule of JOB_SCHEDULES) {
    await queue.upsertJobScheduler(
      schedule.id,
      { pattern: schedule.pattern, tz: MAINTENANCE_TIMEZONE },
      {
        name: schedule.name,
        data: {},
        opts: MAINTENANCE_JOB_OPTIONS,
      },
    );
  }
}
