import {
  ResponsiveTable,
  type ResponsiveTableColumn,
} from "@/components/shared/responsive-table";
import type { DailySignups } from "@/lib/types/contracts";

/** Tanggal A-42 adalah tanggal kalender WIB; format memakai UTC agar stabil. */
const DAY_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Contoh: `2026-12-12` → "Sabtu, 12 Des 2026" (mockup P-17). */
export function formatDayLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);

  if (Number.isNaN(parsed.getTime())) return date;

  return DAY_FORMATTER.format(parsed);
}

interface SignupTableRow {
  key: string;
  label: string;
  students: number;
  organizers: number;
  /** Baris ringkasan "Total Periode" ditampilkan lebih tebal. */
  total?: boolean;
}

export interface SignupTableProps {
  series: DailySignups["series"];
}

/**
 * Tabel alternatif grafik P-17 (UIUX 7: "Grafik punya ... tabel data sebagai
 * alternatif"). Selalu menampilkan 7 hari terakhir dari deret terpilih, urut
 * menurun seperti mockup, ditutup baris total periode tersebut.
 */
export function SignupTable({ series }: SignupTableProps) {
  if (series.length === 0) {
    return (
      <p role="status" className="text-small text-text-muted">
        Belum ada data untuk periode ini.
      </p>
    );
  }

  const recent = series.slice(-7).reverse();
  const rows: SignupTableRow[] = recent.map((point) => ({
    key: point.date,
    label: formatDayLabel(point.date),
    students: point.students,
    organizers: point.organizers,
  }));
  const totals = recent.reduce(
    (sum, point) => ({
      students: sum.students + point.students,
      organizers: sum.organizers + point.organizers,
    }),
    { students: 0, organizers: 0 },
  );

  rows.push({
    key: "total",
    label: "Total Periode",
    students: totals.students,
    organizers: totals.organizers,
    total: true,
  });

  const columns: ResponsiveTableColumn<SignupTableRow>[] = [
    {
      key: "date",
      header: "Tanggal",
      cell: (row) => (
        <span
          className={row.total ? "font-semibold text-text" : "text-text-muted"}
        >
          {row.label}
        </span>
      ),
    },
    {
      key: "students",
      header: "Mahasiswa",
      className: "tabular-nums",
      cell: (row) => (
        <span className={row.total ? "font-semibold text-text" : undefined}>
          {row.students}
        </span>
      ),
    },
    {
      key: "organizers",
      header: "Penyelenggara",
      className: "tabular-nums",
      cell: (row) => (
        <span className={row.total ? "font-semibold text-text" : undefined}>
          {row.organizers}
        </span>
      ),
    },
  ];

  return (
    <ResponsiveTable
      columns={columns}
      rows={rows}
      rowKey={(row) => row.key}
      caption="Data akun baru 7 hari terakhir"
    />
  );
}
