import type { AnalyticsSnapshot } from "./admin-analytics.repository.js";
import { addDays, dateSeries, JAKARTA_TIMEZONE } from "./jakarta-date.js";

export interface DailySignupPointDto {
  date: string;
  students: number;
  organizers: number;
}

export interface DailySignupsDto {
  range: { from: string; to: string; timezone: typeof JAKARTA_TIMEZONE };
  series: DailySignupPointDto[];
  totals: {
    newStudents: number;
    newOrganizers: number;
    totalStudents: number;
    pendingVerifications: number;
  };
  /** Data periode sebelumnya untuk perhitungan trend. */
  previousTotals?: {
    newStudents: number;
    newOrganizers: number;
  };
}

/**
 * A-42: deret `days` hari kalender WIB tanpa celah dan urut naik. Hari tanpa
 * data diisi 0 agar grafik dan tabel 7 hari terakhir di P-17 tetap utuh.
 */
export function toDailySignupsDto(
  snapshot: AnalyticsSnapshot,
  days: number,
  to: string,
  previousSnapshot?: AnalyticsSnapshot,
): DailySignupsDto {
  const dates = dateSeries(to, days);
  const byDate = new Map(snapshot.daily.map((row) => [row.date, row]));

  const series = dates.map((date) => {
    const row = byDate.get(date);

    return {
      date,
      students: row?.students ?? 0,
      organizers: row?.organizers ?? 0,
    };
  });

  const newStudents = series.reduce(
    (total, point) => total + point.students,
    0,
  );
  const newOrganizers = series.reduce(
    (total, point) => total + point.organizers,
    0,
  );

  const dto: DailySignupsDto = {
    range: { from: dates[0] ?? to, to, timezone: JAKARTA_TIMEZONE },
    series,
    totals: {
      newStudents,
      newOrganizers,
      totalStudents: snapshot.totalStudents,
      pendingVerifications: snapshot.pendingVerifications,
    },
  };

  // Hitung totals periode sebelumnya jika tersedia
  if (previousSnapshot) {
    const prevDates = dateSeries(addDays(to, -days), days);
    const prevByDate = new Map(previousSnapshot.daily.map((row) => [row.date, row]));

    const prevNewStudents = prevDates.reduce(
      (total, date) => total + (prevByDate.get(date)?.students ?? 0),
      0,
    );
    const prevNewOrganizers = prevDates.reduce(
      (total, date) => total + (prevByDate.get(date)?.organizers ?? 0),
      0,
    );

    dto.previousTotals = {
      newStudents: prevNewStudents,
      newOrganizers: prevNewOrganizers,
    };
  }

  return dto;
}
