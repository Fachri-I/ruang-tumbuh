"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailySignups } from "@/lib/types/contracts";

const tooltipStyle = {
  borderRadius: "var(--radius-lg)",
  border: "1px solid var(--color-border)",
  background: "var(--color-surface)",
  fontSize: 12,
  color: "var(--color-text)",
};

function shortDateLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);

  if (Number.isNaN(parsed.getTime())) return date;

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(parsed);
}

export interface SignupChartProps {
  series: DailySignups["series"];
}

/**
 * Grafik garis P-17 dengan dua seri: mahasiswa (garis penuh biru) dan
 * penyelenggara (garis putus-putus oranye). Dimuat dinamis tanpa SSR oleh
 * `signup-chart-lazy` agar Recharts tidak masuk bundel awal. Tabel "Data 7
 * hari terakhir" menjadi alternatif teksnya (UIUX P-17).
 */
export function SignupChart({ series }: SignupChartProps) {
  const data = series.map((point) => ({
    ...point,
    label: shortDateLabel(point.date),
  }));

  return (
    <div
      role="img"
      aria-label="Grafik garis akun baru per hari"
      className="h-64 w-full"
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 8, right: 16, bottom: 0, left: -16 }}
        >
          <CartesianGrid
            stroke="var(--color-border)"
            strokeDasharray="3 3"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--color-text-subtle)", fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: "var(--color-border)" }}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: "var(--color-text-subtle)", fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--color-text)" }}
            cursor={{ stroke: "var(--color-border-strong)" }}
          />
          <Line
            type="monotone"
            dataKey="students"
            name="Mahasiswa"
            stroke="var(--color-primary)"
            strokeWidth={3}
            dot={{ r: 3, strokeWidth: 2, fill: "var(--color-surface)" }}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="organizers"
            name="Penyelenggara"
            stroke="var(--color-cat-kepanitiaan-ink)"
            strokeWidth={3}
            strokeDasharray="6 4"
            dot={{ r: 3, strokeWidth: 2, fill: "var(--color-surface)" }}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
