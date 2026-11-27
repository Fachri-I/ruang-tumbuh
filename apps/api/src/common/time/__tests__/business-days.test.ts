import { describe, expect, it } from "vitest";
import { overdueCutoff } from "../business-days.js";

/**
 * Kasus acuan BACKEND 14: Jumat, Sabtu, Minggu, dan Senin. Semua waktu
 * ditulis UTC; WIB = UTC+7.
 */
describe("overdueCutoff", () => {
  it("Jumat 10.00 WIB mundur ke Rabu 10.00 WIB", () => {
    const now = new Date("2026-11-13T03:00:00.000Z"); // Jumat 10.00 WIB

    expect(overdueCutoff(now).toISOString()).toBe(
      "2026-11-11T03:00:00.000Z",
    ); // Rabu 10.00 WIB
  });

  it("Sabtu 10.00 WIB melewati akhir pekan ke Kamis 10.00 WIB", () => {
    const now = new Date("2026-11-14T03:00:00.000Z"); // Sabtu 10.00 WIB

    expect(overdueCutoff(now).toISOString()).toBe(
      "2026-11-12T03:00:00.000Z",
    ); // Kamis 10.00 WIB
  });

  it("Minggu 10.00 WIB melewati akhir pekan ke Kamis 10.00 WIB", () => {
    const now = new Date("2026-11-15T03:00:00.000Z"); // Minggu 10.00 WIB

    expect(overdueCutoff(now).toISOString()).toBe(
      "2026-11-12T03:00:00.000Z",
    ); // Kamis 10.00 WIB
  });

  it("Senin 10.00 WIB mundur ke Kamis 10.00 WIB", () => {
    const now = new Date("2026-11-09T03:00:00.000Z"); // Senin 10.00 WIB

    expect(overdueCutoff(now).toISOString()).toBe(
      "2026-11-05T03:00:00.000Z",
    ); // Kamis 10.00 WIB
  });

  it("batas hari mengikuti WIB, bukan UTC", () => {
    // Senin 01.00 WIB (Minggu 18.00 UTC): dua hari kerja sebelumnya = Kamis.
    const now = new Date("2026-11-08T18:00:00.000Z");

    expect(overdueCutoff(now).toISOString()).toBe(
      "2026-11-04T18:00:00.000Z",
    ); // Kamis 01.00 WIB
  });

  it("menghormati jumlah hari kerja kustom", () => {
    const now = new Date("2026-11-13T03:00:00.000Z"); // Jumat

    expect(overdueCutoff(now, 1).toISOString()).toBe(
      "2026-11-12T03:00:00.000Z",
    ); // Kamis
    expect(overdueCutoff(now, 0).toISOString()).toBe(now.toISOString());
  });

  it("menolak jumlah hari kerja negatif atau bukan bilangan bulat", () => {
    const now = new Date("2026-11-13T03:00:00.000Z");

    expect(() => overdueCutoff(now, -1)).toThrow(RangeError);
    expect(() => overdueCutoff(now, 1.5)).toThrow(RangeError);
  });
});
