"use client";

import { useState } from "react";
import {
  Building2,
  ChartLine,
  ClipboardCheck,
  GraduationCap,
  TrendingUp,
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

interface SummaryCardConfig {
  key: keyof DailySignups["totals"];
  label: string;
  caption: string;
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  showTrend: boolean;
  trendIcon?: LucideIcon;
  badgeText?: string;
  badgeBg?: string;
  badgeColor?: string;
}

const SUMMARY_CARDS: SummaryCardConfig[] = [
  {
    key: "newStudents",
    label: "Mahasiswa baru",
    caption: "vs minggu lalu",
    icon: GraduationCap,
    iconBg: "bg-primary-soft",
    iconColor: "text-primary-ink",
    showTrend: true,
    trendIcon: TrendingUp,
  },
  {
    key: "newOrganizers",
    label: "Penyelenggara baru",
    caption: "vs minggu lalu",
    icon: Building2,
    iconBg: "bg-warning-bg",
    iconColor: "text-warning-ink",
    showTrend: true,
    trendIcon: TrendingUp,
  },
  {
    key: "totalStudents",
    label: "Total mahasiswa",
    caption: "Akun aktif terverifikasi",
    icon: Users,
    iconBg: "bg-info-bg",
    iconColor: "text-info-ink",
    showTrend: false,
  },
  {
    key: "pendingVerifications",
    label: "Antrean verifikasi",
    caption: "Menunggu peninjauan",
    icon: ClipboardCheck,
    iconBg: "bg-danger-bg",
    iconColor: "text-danger",
    showTrend: false,
    badgeText: "Perlu tindakan",
    badgeBg: "bg-danger-bg",
    badgeColor: "text-danger",
  },
];

/** Hitung persentase perubahan: ((current - previous) / previous) * 100 */
function calculateTrend(current: number, previous: number | undefined): string | null {
  if (previous === undefined || previous === 0) {
    return current > 0 ? "+100%" : "0%";
  }
  const pct = ((current - previous) / previous) * 100;
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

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
        className="grid grid-cols-2 gap-[var(--space-3)] sm:gap-[var(--space-4)] xl:grid-cols-4"
      >
        {SUMMARY_CARDS.map((card) => (
          <div
            key={card.key}
            className="flex flex-col justify-between rounded-2xl bg-surface p-3 sm:p-4 shadow-sm"
          >
            <div className="flex items-center justify-between mb-2 sm:mb-2">
              <div className="h-4 w-2/3 animate-pulse rounded bg-border" />
              <div className="size-8 sm:size-7 animate-pulse rounded-lg bg-border shrink-0" />
            </div>
            <div className="flex flex-col gap-1.5 sm:gap-1">
              <div className="h-8 sm:h-7 w-1/2 animate-pulse rounded bg-border" />
              <div className="h-3 w-3/4 animate-pulse rounded bg-border" />
            </div>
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
          <h1 className="text-h2 md:text-h1 font-bold tracking-tight text-text">
            Analitik
          </h1>
          <p className="max-w-2xl text-small md:text-body text-text-muted">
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
              className="grid grid-cols-2 gap-[var(--space-3)] sm:gap-[var(--space-4)] xl:grid-cols-4"
            >
              {SUMMARY_CARDS.map((card) => {
                const Icon = card.icon;
                const TrendIcon = card.trendIcon;

                // Hitung trend dari data aktual
                const currentValue = data.totals[card.key];
                const previousValue = card.showTrend
                  ? data.previousTotals?.[card.key as keyof typeof data.previousTotals]
                  : undefined;
                const trend = card.showTrend ? calculateTrend(currentValue, previousValue) : null;
                const hasBadge = !!card.badgeText;

                return (
                  <article
                    key={card.key}
                    className="flex flex-col rounded-2xl bg-surface p-3 sm:p-4 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div className="flex items-center justify-between mb-3 sm:mb-2">
                      <h2 className="text-label font-medium text-text-muted">
                        {card.label}
                      </h2>
                      <span
                        aria-hidden="true"
                        className={`flex size-8 sm:size-7 items-center justify-center rounded-lg shrink-0 ${card.iconBg} ${card.iconColor}`}
                      >
                        <Icon className="size-5 sm:size-5" />
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5 sm:gap-1">
                      <p className="text-h2 font-bold leading-none tracking-tight text-text tabular-nums">
                        {currentValue.toLocaleString("id-ID")}
                      </p>
                      {trend && TrendIcon ? (
                        <div className="flex items-center gap-1 mt-1 sm:mt-0.5 flex-wrap">
                          <span className="inline-flex items-center text-success-ink font-label-sm font-semibold">
                            <TrendIcon className="size-3.5" />
                            {trend}
                          </span>
                          <span className="text-text-muted font-caption sm:text-caption truncate">
                            {card.caption}
                          </span>
                        </div>
                      ) : hasBadge ? (
                        <div className="flex items-center gap-1 mt-1 sm:mt-0.5 flex-wrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full font-caption sm:font-label-sm font-medium ${card.badgeBg} ${card.badgeColor}`}
                          >
                            {card.badgeText}
                          </span>
                          <span className="text-text-muted font-caption sm:text-caption truncate">
                            {card.caption}
                          </span>
                        </div>
                      ) : (
                        <p className="text-small text-text-muted mt-1 sm:mt-0.5 truncate">
                          {card.caption}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>

            <section
              aria-labelledby="signup-chart-heading"
              className="rounded-[var(--radius-xl)] bg-surface p-[var(--space-4)] md:p-[var(--space-6)] shadow-sm"
            >
              <div className="flex flex-col gap-[var(--space-3)] border-b border-border pb-[var(--space-4)] sm:flex-row sm:items-start sm:justify-between">
                <div className="flex flex-col gap-[var(--space-1)]">
                  <h2
                    id="signup-chart-heading"
                    className="text-h4 md:text-h3 font-semibold text-text"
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
              className="rounded-[var(--radius-xl)] bg-surface p-[var(--space-4)] md:p-[var(--space-6)] shadow-sm"
            >
              <div className="flex flex-col gap-[var(--space-1)]">
                <h2
                  id="signup-table-heading"
                  className="text-h4 md:text-h3 font-semibold text-text"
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
