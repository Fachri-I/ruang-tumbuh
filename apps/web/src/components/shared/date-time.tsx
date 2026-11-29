import {
  DEFAULT_TIME_ZONE,
  formatDateTime,
  type DateTimeMode,
} from "@/lib/format/datetime";

export interface DateTimeProps {
  /** ISO 8601 UTC dari API. */
  value: string;
  mode?: DateTimeMode;
  /** Zona IANA eksplisit; tanpa prop, zona acuan (WIB) dipakai. */
  timeZone?: string;
  className?: string;
}

/**
 * Menampilkan waktu dalam zona acuan (WIB) agar render server dan klien
 * selalu identik — mencegah hydration mismatch.
 */
export function DateTime({
  value,
  mode = "full",
  timeZone = DEFAULT_TIME_ZONE,
  className,
}: DateTimeProps) {
  return (
    <time dateTime={value} className={className}>
      {formatDateTime(value, mode, timeZone)}
    </time>
  );
}
