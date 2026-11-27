import { Inject, Injectable } from "@nestjs/common";
import {
  organizationVerifications,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { and, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { DB, type DbConnection } from "../../common/db/db.module.js";

/** Satu hari kalender WIB dengan jumlah akun baru. */
export interface DailySignupRow {
  date: string;
  students: number;
  organizers: number;
}

export interface AnalyticsSnapshot {
  /** Hanya hari yang memiliki data; pengisian celah dilakukan presenter. */
  daily: DailySignupRow[];
  totalStudents: number;
  pendingVerifications: number;
}

/** Batas bawah hari WIB dalam bentuk `timestamptz` agar indeks tetap dipakai. */
function wibDayStart(date: string) {
  return sql`(${date}::date)::timestamp AT TIME ZONE 'Asia/Jakarta'`;
}

/** Batas atas eksklusif: awal hari WIB berikutnya. */
function wibDayEndExclusive(date: string) {
  return sql`((${date}::date + 1)::timestamp) AT TIME ZONE 'Asia/Jakarta'`;
}

/**
 * Agregasi A-42 langsung di PostgreSQL (D-19). Pengelompokan memakai tanggal
 * kalender WIB, bukan UTC, sehingga pendaftaran pukul 00.30 WIB masuk ke hari
 * yang sama di UI.
 */
@Injectable()
export class AdminAnalyticsRepository {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  async snapshot(fromDate: string, toDate: string): Promise<AnalyticsSnapshot> {
    const { db } = this.connection;

    const studentDay = sql<string>`(${students.createdAt} AT TIME ZONE 'Asia/Jakarta')::date::text`;
    const organizerDay = sql<string>`(${organizations.createdAt} AT TIME ZONE 'Asia/Jakarta')::date::text`;

    const [studentRows, organizerRows, studentTotals, pendingRows] =
      await Promise.all([
        db
          .select({ date: studentDay, total: sql<number>`count(*)::int` })
          .from(students)
          .where(
            and(
              gte(students.createdAt, wibDayStart(fromDate)),
              lt(students.createdAt, wibDayEndExclusive(toDate)),
            ),
          )
          .groupBy(studentDay),
        db
          .select({ date: organizerDay, total: sql<number>`count(*)::int` })
          .from(organizations)
          .where(
            and(
              gte(organizations.createdAt, wibDayStart(fromDate)),
              lt(organizations.createdAt, wibDayEndExclusive(toDate)),
            ),
          )
          .groupBy(organizerDay),
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(students)
          .where(isNull(students.deletedAt)),
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(organizationVerifications)
          .where(eq(organizationVerifications.status, "PENDING")),
      ]);

    const byDate = new Map<string, DailySignupRow>();
    const rowFor = (date: string): DailySignupRow => {
      const existing = byDate.get(date);
      if (existing) {
        return existing;
      }

      const created: DailySignupRow = { date, students: 0, organizers: 0 };
      byDate.set(date, created);
      return created;
    };

    for (const row of studentRows) {
      rowFor(row.date).students = row.total;
    }
    for (const row of organizerRows) {
      rowFor(row.date).organizers = row.total;
    }

    return {
      daily: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
      totalStudents: studentTotals[0]?.total ?? 0,
      pendingVerifications: pendingRows[0]?.total ?? 0,
    };
  }
}
