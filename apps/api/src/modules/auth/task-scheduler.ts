import { Injectable } from "@nestjs/common";

export const TASK_SCHEDULER = Symbol("TASK_SCHEDULER");

/**
 * Penjadwal pekerjaan setelah respons dikirim (anti-enumerasi A-04, A-08).
 * Abstraksi ini membuat urutan "respons dulu, kerja kemudian" dapat diuji.
 */
export interface TaskScheduler {
  schedule(task: () => Promise<void>): void;
}

@Injectable()
export class ImmediateTaskScheduler implements TaskScheduler {
  schedule(task: () => Promise<void>): void {
    setImmediate(() => {
      void task();
    });
  }
}
