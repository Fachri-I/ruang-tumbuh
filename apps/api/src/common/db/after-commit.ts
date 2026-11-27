import { Logger } from "@nestjs/common";

export type AfterCommit = () => void | Promise<void>;

export interface LoggerLike {
  error(message: string, trace?: string): void;
}

const defaultLogger = new Logger("AfterCommit");

/**
 * Menjalankan efek samping (contoh: enqueue email) hanya setelah transaksi
 * database berhasil. Kegagalan satu tugas dicatat dan tidak menggagalkan
 * respons bisnis yang sudah commit (BACKEND 8.3).
 */
export async function runAfterCommit(
  tasks: readonly AfterCommit[],
  logger: LoggerLike = defaultLogger,
): Promise<void> {
  for (const task of tasks) {
    try {
      await task();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error(`[after_commit_failed] ${message}`);
    }
  }
}
