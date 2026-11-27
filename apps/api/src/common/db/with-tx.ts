import type { Database } from "@ruang-tumbuh/db";
import { isRetryablePgError } from "../errors/pg-error-map.js";
import {
  type AfterCommit,
  type LoggerLike,
  runAfterCommit,
} from "./after-commit.js";

export type Db = Pick<Database, "transaction">;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export interface WithTxOptions {
  /** Jumlah percobaan ulang maksimum (awal 2, total 3 percobaan). */
  maxRetries?: number;
  sleep?: (milliseconds: number) => Promise<void>;
  jitter?: () => number;
  logger?: LoggerLike;
}

const defaultSleep = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const defaultJitter = (): number => Math.floor(Math.random() * 25);

/**
 * Menjalankan transaksi dengan retry untuk deadlock (`40P01`) dan
 * serialization failure (`40001`), lalu menjalankan `afterCommit` hanya
 * setelah commit berhasil (BACKEND 4.2).
 */
export async function withTx<T>(
  db: Db,
  fn: (tx: Tx) => Promise<T>,
  afterCommit: readonly AfterCommit[] = [],
  options: WithTxOptions = {},
): Promise<T> {
  const {
    maxRetries = 2,
    sleep = defaultSleep,
    jitter = defaultJitter,
    logger,
  } = options;

  for (let attempt = 0; ; attempt++) {
    try {
      const result = await db.transaction(fn);
      await runAfterCommit(afterCommit, logger);
      return result;
    } catch (error) {
      if (attempt < maxRetries && isRetryablePgError(error)) {
        await sleep(25 * 2 ** attempt + jitter());
        continue;
      }

      throw error;
    }
  }
}
