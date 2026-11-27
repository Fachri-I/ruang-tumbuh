import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIME_ZONE,
  formatDateTime,
  remainingDays,
  remainingDaysLabel,
} from "./datetime";

const EVENT_DATE = "2026-11-15T03:00:00.000Z";

describe("formatDateTime", () => {
  it("menampilkan tanggal lengkap dengan nama hari", () => {
    expect(formatDateTime(EVENT_DATE, "date", "Asia/Jakarta")).toBe(
      "Minggu, 15 Nov 2026",
    );
  });

  it("menampilkan jam dan akhiran zona Indonesia", () => {
    expect(formatDateTime(EVENT_DATE, "time", "Asia/Jakarta")).toBe(
      "10.00 WIB",
    );
    expect(formatDateTime(EVENT_DATE, "time", "Asia/Makassar")).toBe(
      "11.00 WITA",
    );
    expect(formatDateTime(EVENT_DATE, "time", "Asia/Jayapura")).toBe(
      "12.00 WIT",
    );
  });

  it("menggabungkan tanggal dan jam pada mode full", () => {
    expect(formatDateTime(EVENT_DATE, "full", "Asia/Jakarta")).toBe(
      "Minggu, 15 Nov 2026, 10.00 WIB",
    );
  });

  it("memakai WIB sebagai zona bawaan", () => {
    expect(DEFAULT_TIME_ZONE).toBe("Asia/Jakarta");
    expect(formatDateTime(EVENT_DATE, "time")).toBe("10.00 WIB");
  });

  it("mengembalikan tanda pisah untuk nilai tidak valid", () => {
    expect(formatDateTime("bukan-tanggal", "full")).toBe("—");
  });
});

describe("remainingDays", () => {
  const now = new Date("2026-11-12T03:00:00.000Z");

  it("membulatkan sisa waktu ke atas dalam hari", () => {
    expect(remainingDays("2026-11-15T02:00:00.000Z", now)).toBe(3);
    expect(remainingDays("2026-11-13T03:00:00.000Z", now)).toBe(1);
  });

  it("mengembalikan nol saat batas sudah lewat", () => {
    expect(remainingDays("2026-11-11T03:00:00.000Z", now)).toBe(0);
    expect(remainingDaysLabel("2026-11-11T03:00:00.000Z", now)).toBe(
      "Ditutup hari ini",
    );
  });

  it("menyusun label sisa hari dan menolak tanggal tidak valid", () => {
    expect(remainingDaysLabel("2026-11-15T02:00:00.000Z", now)).toBe(
      "Sisa 3 hari",
    );
    expect(remainingDaysLabel("bukan-tanggal", now)).toBeNull();
  });
});
