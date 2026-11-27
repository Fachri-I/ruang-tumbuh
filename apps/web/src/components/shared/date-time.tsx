"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_TIME_ZONE,
  formatDateTime,
  resolveUserTimeZone,
  type DateTimeMode,
} from "@/lib/format/datetime";

export interface DateTimeProps {
  /** ISO 8601 UTC dari API. */
  value: string;
  mode?: DateTimeMode;
  /** Zona IANA eksplisit; tanpa prop, zona pengguna dipakai setelah mount. */
  timeZone?: string;
  className?: string;
}

/**
 * Menampilkan waktu dalam zona pengguna (UIUX 7). Render pertama memakai WIB
 * agar cocok dengan HTML server, lalu berganti ke zona peramban setelah mount
 * sehingga tidak ada hydration mismatch.
 */
export function DateTime({
  value,
  mode = "full",
  timeZone,
  className,
}: DateTimeProps) {
  const [userZone, setUserZone] = useState(DEFAULT_TIME_ZONE);

  useEffect(() => {
    if (!timeZone) setUserZone(resolveUserTimeZone());
  }, [timeZone]);

  const zone = timeZone ?? userZone;

  return (
    <time dateTime={value} className={className}>
      {formatDateTime(value, mode, zone)}
    </time>
  );
}
