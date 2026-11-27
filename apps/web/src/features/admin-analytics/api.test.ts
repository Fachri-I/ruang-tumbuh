import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { dailySignupsFor } from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import { getDailySignups } from "./api";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("getDailySignups (A-42)", () => {
  it("mengembalikan deret lengkap untuk rentang 7 hari", async () => {
    const data = await getDailySignups(7);

    expect(data.series).toHaveLength(7);
    expect(data.range).toMatchObject({
      from: data.series[0]?.date,
      to: "2026-10-28",
      timezone: "Asia/Jakarta",
    });
    expect(data.totals).toMatchObject({
      totalStudents: 1820,
      pendingVerifications: 48,
    });
    expect(data.totals.newStudents).toBe(
      data.series.reduce((total, point) => total + point.students, 0),
    );
  });

  it("mengembalikan deret menaik untuk rentang lain", async () => {
    const data = await getDailySignups(30);

    expect(data.series).toHaveLength(30);
    expect(data.series).toEqual(dailySignupsFor(30).series);
  });

  it("menolak rentang di luar 7, 30, atau 90", async () => {
    await expect(getDailySignups(15)).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
    });
  });
});
