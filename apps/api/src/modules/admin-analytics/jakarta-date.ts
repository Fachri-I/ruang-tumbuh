/** Zona waktu agregasi harian admin (A-42, D-19). */
export const JAKARTA_TIMEZONE = "Asia/Jakarta";

const JAKARTA_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: JAKARTA_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Tanggal kalender WIB untuk satu instan, dalam bentuk `YYYY-MM-DD`.
 *
 * `formatToParts` dipakai agar hasil tidak bergantung pada locale sistem:
 * `en-CA` tidak selalu tersedia pada build Node dengan ICU terbatas.
 */
export function jakartaDate(now: Date): string {
  const parts = JAKARTA_FORMATTER.formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

/** Menggeser tanggal `YYYY-MM-DD` sebanyak `days` hari (aritmetika UTC). */
export function addDays(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);

  return shifted.toISOString().slice(0, 10);
}

/**
 * Deret tanggal `days` hari yang berakhir pada `to`, urut naik dan tanpa
 * celah (A-42). Hari tanpa data tetap muncul dengan nilai 0 di presenter.
 */
export function dateSeries(to: string, days: number): string[] {
  const from = addDays(to, -(days - 1));

  return Array.from({ length: days }, (_, index) => addDays(from, index));
}
