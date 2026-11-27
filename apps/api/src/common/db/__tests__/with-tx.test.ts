import { describe, expect, it, vi } from "vitest";
import type { LoggerLike } from "../after-commit.js";
import { type Db, type Tx, withTx } from "../with-tx.js";

function pgError(code: string): Error {
  return Object.assign(new Error("postgres error"), { code });
}

function fakeDb(
  handler: (fn: (tx: Tx) => Promise<unknown>) => Promise<unknown>,
): Db {
  return { transaction: handler } as unknown as Db;
}

function noSleep(): Promise<void> {
  return Promise.resolve();
}

describe("withTx", () => {
  it("mengembalikan hasil transaksi dan menjalankan body", async () => {
    const body = vi.fn(async () => "selesai");
    const db = fakeDb(async (fn) => fn({} as Tx));

    const result = await withTx(db, body, [], { sleep: noSleep });

    expect(result).toBe("selesai");
    expect(body).toHaveBeenCalledTimes(1);
  });

  it("mengulang deadlock 40P01 lalu berhasil", async () => {
    let attempts = 0;
    const sleeps: number[] = [];
    const db = fakeDb(async (fn) => {
      attempts++;
      if (attempts < 3) {
        throw pgError("40P01");
      }
      return fn({} as Tx);
    });

    const result = await withTx(db, async () => "ok", [], {
      sleep: async (milliseconds) => {
        sleeps.push(milliseconds);
      },
      jitter: () => 0,
    });

    expect(result).toBe("ok");
    expect(attempts).toBe(3);
    expect(sleeps).toEqual([25, 50]);
  });

  it("mengulang serialization failure 40001", async () => {
    let attempts = 0;
    const db = fakeDb(async (fn) => {
      attempts++;
      if (attempts === 1) {
        throw pgError("40001");
      }
      return fn({} as Tx);
    });

    await withTx(db, async () => "ok", [], {
      sleep: noSleep,
      jitter: () => 0,
    });

    expect(attempts).toBe(2);
  });

  it("berhenti setelah 2 percobaan ulang bila deadlock terus terjadi", async () => {
    let attempts = 0;
    const db = fakeDb(async () => {
      attempts++;
      throw pgError("40P01");
    });

    await expect(
      withTx(db, async () => "tidak pernah", [], {
        sleep: noSleep,
        jitter: () => 0,
      }),
    ).rejects.toMatchObject({ code: "40P01" });

    expect(attempts).toBe(3);
  });

  it("tidak mengulang galat non-retryable", async () => {
    let attempts = 0;
    const db = fakeDb(async () => {
      attempts++;
      throw pgError("23505");
    });

    await expect(
      withTx(db, async () => "tidak pernah", [], { sleep: noSleep }),
    ).rejects.toMatchObject({ code: "23505" });

    expect(attempts).toBe(1);
  });

  it("menjalankan afterCommit hanya setelah transaksi berhasil", async () => {
    const events: string[] = [];
    const db = fakeDb(async (fn) => {
      events.push("begin");
      const result = await fn({} as Tx);
      events.push("commit");
      return result;
    });

    await withTx(
      db,
      async () => {
        events.push("body");
        return "ok";
      },
      [
        () => {
          events.push("after-1");
        },
        async () => {
          events.push("after-2");
        },
      ],
      { sleep: noSleep },
    );

    expect(events).toEqual(["begin", "body", "commit", "after-1", "after-2"]);
  });

  it("tidak menjalankan afterCommit bila transaksi gagal", async () => {
    const afterCommit = vi.fn();
    const db = fakeDb(async () => {
      throw pgError("23505");
    });

    await expect(
      withTx(db, async () => "tidak pernah", [afterCommit], {
        sleep: noSleep,
      }),
    ).rejects.toBeDefined();

    expect(afterCommit).not.toHaveBeenCalled();
  });

  it("mencatat kegagalan afterCommit tanpa menggagalkan hasil transaksi", async () => {
    const logger: LoggerLike = { error: vi.fn() };
    const db = fakeDb(async (fn) => fn({} as Tx));

    const result = await withTx(
      db,
      async () => "tetap sukses",
      [
        () => {
          throw new Error("redis mati");
        },
      ],
      { sleep: noSleep, logger },
    );

    expect(result).toBe("tetap sukses");
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining("after_commit_failed"),
    );
  });
});
