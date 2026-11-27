"use client";

import dynamic from "next/dynamic";

function ChartSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-64 w-full items-center justify-center"
    >
      <span className="text-small text-text-muted">Memuat grafik…</span>
    </div>
  );
}

/**
 * P-17: Recharts dimuat dinamis dengan `ssr: false` (DoD W5-06) agar bundle
 * awal halaman analitik tetap ringan. Tabel alternatif dirender terpisah.
 */
export const SignupChart = dynamic(
  () => import("./signup-chart").then((module) => module.SignupChart),
  { ssr: false, loading: () => <ChartSkeleton /> },
);
