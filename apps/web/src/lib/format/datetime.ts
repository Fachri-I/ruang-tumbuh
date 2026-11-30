/**
 * Format waktu UIUX 7: tanggal dan jam ditampilkan dalam zona pengguna dengan
 * akhiran WIB/WITA/WIT. API mengirim ISO 8601 UTC (DESIGN_PLAN 3.8).
 */

export type DateTimeMode = "date" | "time" | "full";

/** Zona acuan saat zona pengguna belum diketahui (render server). */
export const DEFAULT_TIME_ZONE = "Asia/Jakarta";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
};

const TIME_FORMAT: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZoneName: "short",
};

function toDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

/** Zona IANA peramban; jatuh ke WIB bila tidak tersedia. */
export function resolveUserTimeZone(): string {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIME_ZONE
    );
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

/**
 * `date` → "Minggu, 15 Nov 2026"; `time` → "10.00 WIB";
 * `full` → "Minggu, 15 Nov 2026, 10.00 WIB".
 */
export function formatDateTime(
  value: string | Date,
  mode: DateTimeMode = "full",
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const date = toDate(value);

  if (!date) return "—";

  const dateText = new Intl.DateTimeFormat("id-ID", {
    ...DATE_FORMAT,
    timeZone,
  }).format(date);

  if (mode === "date") return dateText;

  const timeText = new Intl.DateTimeFormat("id-ID", {
    ...TIME_FORMAT,
    timeZone,
  }).format(date);

  return mode === "time" ? timeText : `${dateText}, ${timeText}`;
}

/**
 * Sisa hari menuju batas pendaftaran (dibulatkan ke atas). `0` berarti batas
 * sudah lewat atau berakhir hari ini.
 */
export function remainingDays(
  deadline: string | Date,
  now: Date = new Date(),
): number | null {
  const date = toDate(deadline);

  if (!date) return null;

  const difference = date.getTime() - now.getTime();

  return difference <= 0 ? 0 : Math.ceil(difference / DAY_IN_MS);
}

export function remainingDaysLabel(
  deadline: string | Date,
  now: Date = new Date(),
): string | null {
  const days = remainingDays(deadline, now);

  if (days === null) return null;
  if (days === 0) return "Ditutup hari ini";

  return `Sisa ${days} hari`;
}

/**
 * Format tanggal dalam gaya Indonesia: "Senin, 15 November 2026"
 * Menggunakan format date-only dari formatDateTime.
 */
export function formatIndonesianDate(value: string | Date): string {
  return formatDateTime(value, "date");
}
