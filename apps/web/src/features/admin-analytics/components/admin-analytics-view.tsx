"use client";

import { useState } from "react";
import {
  Building2,
  ChartLine,
  ClipboardCheck,
  GraduationCap,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { ErrorState } from "@/components/feedback/error-state";
import { TabFilter } from "@/components/shared/tab-filter";
import { ApiError } from "@/lib/api/errors";
import type { DailySignups } from "@/lib/types/contracts";
import { useDailySignups } from "../hooks";
import { SignupChart } from "./signup-chart-lazy";
import { SignupTable } from "./signup-table";

/** Rentang A-42: hanya 7, 30, atau 90 hari kalender WIB. */
export const ANALYTICS_RANGES = [7, 30, 90] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const DEFAULT_ANALYTICS_RANGE: AnalyticsRange = 7;

const RANGE_TABS = ANALYTICS_RANGES.map((days) => ({
  value: String(days),
  label: `${days} hari`,
}));

function parseRange(value: string): AnalyticsRange {
  const parsed = Number(value);

  return (ANALYTICS_RANGES as readonly number[]).includes(parsed)
    ? (parsed as AnalyticsRange)
    : DEFAULT_ANALYTICS_RANGE;
}

interface SummaryCard {
  key: keyof DailySignups["totals"];
  label: string;
  caption: string;
  icon: LucideIcon;
}

const SUMMARY_CARDS: SummaryCard[] = [
  {
    key: "newStudents",
    label: "Mahasiswa baru",
    caption: "Akun mahasiswa terdaftar pada periode ini",
    icon: GraduationCap,
  },
  {
    key: "newOrganizers",
    label: "Penyelenggara baru",
    caption: "Akun penyelenggara terdaftar pada periode ini",
    icon: Building2,
  },
  {
    key: "totalStudents",
    label: "Total mahasiswa",
    caption: "Akun aktif terverifikasi",
    icon: Users,
  },
  {
    key: "pendingVerifications",
    label: "Antrean verifikasi",
    caption: "Perlu tindakan",
    icon: ClipboardCheck,
  },
];

function AnalyticsSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-[var(--space-6)]"
    >
      <span className="sr-only">Memuat analitik…</span>
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 xl:grid-cols-4"
      >
        {SUMMARY_CARDS.map((card) => (
          <div
            key={card.key}
            className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm"
          >
            <div className="h-4 w-2/3 animate-pulse rounded bg-border" />
            <div className="h-8 w-1/2 animate-pulse rounded bg-border" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-border" />
          </div>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
      >
        <div className="h-6 w-1/3 animate-pulse rounded bg-border" />
        <div className="h-64 w-full animate-pulse rounded bg-border" />
      </div>
    </div>
  );
}

function ChartEmptyState() {
  return (
    <div className="flex h-64 w-full flex-col items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-lg)] border border-dashed border-border bg-canvas text-center">
      <ChartLine aria-hidden="true" className="size-6 text-text-subtle" />
      <p role="status" className="text-small text-text-muted">
        Belum ada data untuk periode ini.
      </p>
    </div>
  );
}

function ChartLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-[var(--space-4)] text-small text-text-muted">
      <li className="inline-flex items-center gap-[var(--space-2)]">
        <span
          aria-hidden="true"
          className="h-0.5 w-6 rounded-full bg-primary"
        />
        Mahasiswa
      </li>
      <li className="inline-flex items-center gap-[var(--space-2)]">
        <span
          aria-hidden="true"
          className="h-0.5 w-6 rounded-full"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, var(--color-cat-kepanitiaan-ink) 0 6px, transparent 6px 10px)",
          }}
        />
        Penyelenggara
      </li>
    </ul>
  );
}

/**
 * P-17 (UIUX P-17): rentang 7/30/90 hari, empat kartu ringkasan, grafik garis
 * dua seri yang dimuat dinamis tanpa SSR, dan tabel 7 hari terakhir sebagai
 * alternatif teks grafik. Tidak ada persentase perbandingan karena A-42 tidak
 * menyediakan data pembanding.
 */
export function AdminAnalyticsView() {
  const [days, setDays] = useState<AnalyticsRange>(DEFAULT_ANALYTICS_RANGE);
  const signups = useDailySignups(days);
  const data = signups.data;

  const hasSeries = data !== undefined && data.series.length > 0;

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <header className="flex flex-col gap-[var(--space-4)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-[var(--space-1)]">
          <h1 className="text-h1 font-bold tracking-tight text-text">
            Analitik
          </h1>
          <p className="max-w-2xl text-body text-text-muted">
            Tinjauan pertumbuhan akun dan aktivitas pendaftaran platform Ruang
            Tumbuh.
          </p>
        </div>
        <TabFilter
          tabs={RANGE_TABS}
          value={String(days)}
          onChange={(value) => setDays(parseRange(value))}
          ariaLabel="Periode waktu"
          className="self-start sm:self-auto"
        />
      </header>

      <div className="mt-[var(--space-6)]">
        {signups.isPending && !data ? (
          <AnalyticsSkeleton />
        ) : signups.isError && !data ? (
          <ErrorState
            error={
              signups.error instanceof ApiError
                ? signups.error
                : { message: "Gagal memuat data analitik. Coba lagi." }
            }
            onRetry={() => void signups.refetch()}
          />
        ) : data ? (
          <div className="flex flex-col gap-[var(--space-6)]">
            {signups.isError ? (
              <Alert tone="danger">
                Data terbaru gagal dimuat. Angka di bawah mungkin sudah tidak
                mutakhir.
              </Alert>
            ) : null}

            <section
              aria-label="Ringkasan analitik"
              className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 xl:grid-cols-4"
            >
              {SUMMARY_CARDS.map((card) => {
                const Icon = card.icon;

                return (
                  <article
                    key={card.key}
                    className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-[var(--space-2)]">
                      <h2 className="text-label font-semibold uppercase tracking-wider text-text-subtle">
                        {card.label}
                      </h2>
                      <span
                        aria-hidden="true"
                        className="flex size-9 items-center justify-center rounded-[var(--radius-lg)] bg-primary-soft text-primary-ink"
                      >
                        <Icon className="size-5" />
                      </span>
                    </div>
                    <p className="text-h1 font-bold leading-none tracking-tight text-text tabular-nums">
                      {data.totals[card.key].toLocaleString("id-ID")}
                    </p>
                    <p className="text-small text-text-muted">{card.caption}</p>
                  </article>
                );
              })}
            </section>

            <section
              aria-labelledby="signup-chart-heading"
              className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
            >
              <div className="flex flex-col gap-[var(--space-3)] border-b border-border pb-[var(--space-4)] sm:flex-row sm:items-start sm:justify-between">
                <div className="flex flex-col gap-[var(--space-1)]">
                  <h2
                    id="signup-chart-heading"
                    className="text-h3 font-semibold text-text"
                  >
                    Akun baru per hari
                  </h2>
                  <p className="max-w-2xl text-small text-text-muted">
                    Tren penambahan akun mahasiswa dan penyelenggara terdaftar
                    selama periode terpilih.
                  </p>
                </div>
                <ChartLegend />
              </div>

              <div className="mt-[var(--space-5)]">
                {hasSeries ? (
                  <SignupChart series={data.series} />
                ) : (
                  <ChartEmptyState />
                )}
              </div>
            </section>

            <section
              aria-labelledby="signup-table-heading"
              className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
            >
              <div className="flex flex-col gap-[var(--space-1)]">
                <h2
                  id="signup-table-heading"
                  className="text-h3 font-semibold text-text"
                >
                  Data 7 hari terakhir
                </h2>
                <p className="text-small text-text-muted">
                  Tabel alternatif aksesibilitas untuk data grafik di atas.
                </p>
              </div>

              <div className="mt-[var(--space-4)]">
                <SignupTable series={data.series} />
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </main>
  );
}
