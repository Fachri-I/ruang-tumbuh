import { describe, expect, it } from "vitest";
import { toDailySignupsDto } from "../admin-analytics.presenter.js";
import { addDays, dateSeries, jakartaDate } from "../jakarta-date.js";

describe("jakarta-date", () => {
  it("memakai tanggal kalender WIB, bukan UTC", () => {
    expect(jakartaDate(new Date("2026-10-28T16:30:00.000Z"))).toBe(
      "2026-10-28",
    );
    expect(jakartaDate(new Date("2026-10-28T17:30:00.000Z"))).toBe(
      "2026-10-29",
    );
  });

  it("menggeser tanggal melewati batas bulan dan tahun", () => {
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("membangun deret urut naik tanpa celah", () => {
    const series = dateSeries("2026-10-28", 7);

    expect(series).toHaveLength(7);
    expect(series[0]).toBe("2026-10-22");
    expect(series[6]).toBe("2026-10-28");
  });
});

describe("toDailySignupsDto", () => {
  it("mengisi hari tanpa data dengan 0 dan menjumlahkan total rentang", () => {
    const dto = toDailySignupsDto(
      {
        daily: [{ date: "2026-10-26", students: 3, organizers: 1 }],
        totalStudents: 100,
        pendingVerifications: 2,
      },
      7,
      "2026-10-28",
    );

    expect(dto.range).toEqual({
      from: "2026-10-22",
      to: "2026-10-28",
      timezone: "Asia/Jakarta",
    });
    expect(dto.series.map((point) => point.date)).toEqual([
      "2026-10-22",
      "2026-10-23",
      "2026-10-24",
      "2026-10-25",
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
    ]);
    expect(dto.series[4]).toEqual({
      date: "2026-10-26",
      students: 3,
      organizers: 1,
    });
    expect(
      dto.series
        .filter((point) => point.date !== "2026-10-26")
        .every((point) => point.students === 0 && point.organizers === 0),
    ).toBe(true);
    expect(dto.totals).toEqual({
      newStudents: 3,
      newOrganizers: 1,
      totalStudents: 100,
      pendingVerifications: 2,
    });
  });

  it("mengabaikan baris di luar rentang dan tetap menghasilkan panjang tetap", () => {
    const dto = toDailySignupsDto(
      {
        daily: [
          { date: "2026-10-01", students: 9, organizers: 9 },
          { date: "2026-10-27", students: 1, organizers: 2 },
        ],
        totalStudents: 0,
        pendingVerifications: 0,
      },
      3,
      "2026-10-28",
    );

    expect(dto.series).toEqual([
      { date: "2026-10-26", students: 0, organizers: 0 },
      { date: "2026-10-27", students: 1, organizers: 2 },
      { date: "2026-10-28", students: 0, organizers: 0 },
    ]);
    expect(dto.totals.newStudents).toBe(1);
    expect(dto.totals.newOrganizers).toBe(2);
  });
});
