import { describe, expect, it, vi } from "vitest";
import {
  JOB_SCHEDULES,
  MAINTENANCE_TIMEZONE,
} from "../job.types.js";
import { registerJobSchedulers } from "../schedule.js";

describe("registerJobSchedulers", () => {
  it("mendaftarkan lima job harian dengan ID stabil dan zona WIB", async () => {
    const upsertJobScheduler = vi.fn().mockResolvedValue({});

    await registerJobSchedulers({ upsertJobScheduler });

    expect(upsertJobScheduler).toHaveBeenCalledTimes(5);

    const calls = upsertJobScheduler.mock.calls;
    expect(calls.map((call) => call[0])).toEqual([
      "purge-tokens-daily",
      "purge-orphan-uploads-daily",
      "reconcile-quota-daily",
      "purge-verification-documents-daily",
      "scrub-form-responses-daily",
    ]);
    expect(calls.map((call) => call[2].name)).toEqual([
      "purge-tokens",
      "purge-orphan-uploads",
      "reconcile-quota",
      "purge-verification-documents",
      "scrub-form-responses",
    ]);
    expect(calls.every((call) => call[1].tz === MAINTENANCE_TIMEZONE)).toBe(
      true,
    );
    expect(calls.every((call) => typeof call[1].pattern === "string")).toBe(
      true,
    );
  });

  it("idempoten: pemanggilan berulang memakai ID yang sama", async () => {
    const upsertJobScheduler = vi.fn().mockResolvedValue({});

    await registerJobSchedulers({ upsertJobScheduler });
    await registerJobSchedulers({ upsertJobScheduler });

    const ids = upsertJobScheduler.mock.calls.map((call) => call[0]);
    expect(new Set(ids).size).toBe(JOB_SCHEDULES.length);
    expect(ids).toHaveLength(JOB_SCHEDULES.length * 2);
  });
});
