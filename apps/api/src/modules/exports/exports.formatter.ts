import { PassThrough, Readable } from "node:stream";
import ExcelJS from "exceljs";
import {
  REGISTRATION_STATUS_LABELS,
  type DynamicFormField,
  type ExportFormat,
} from "@ruang-tumbuh/shared";
import type {
  RegistrantEventRecord,
  RegistrantRecord,
} from "../registrations/registrations.repository.js";

/**
 * Kolom tetap A-34, diikuti satu kolom per `label` pada `dynamicFormSchema`
 * sesuai urutan skema.
 */
export const FIXED_EXPORT_HEADERS = [
  "No",
  "Nama",
  "Email",
  "NIM",
  "Status",
  "Tanggal Daftar (WIB)",
  "Catatan Seleksi",
] as const;

export const EXPORT_CONTENT_TYPES: Record<ExportFormat, string> = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/** Sel yang diawali karakter ini dapat dieksekusi sebagai formula (S-16). */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

const WIB_DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export interface ExportTable {
  headers: string[];
  rows: string[][];
}

/**
 * S-16/T-14: awali sel berbahaya dengan apostrof agar Excel memperlakukannya
 * sebagai teks. Berlaku untuk CSV maupun XLSX.
 */
export function sanitizeCell(value: string): string {
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "boolean") {
    return value ? "Ya" : "Tidak";
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (typeof value === "string") {
    return value;
  }

  return String(value);
}

/** `YYYY-MM-DD HH:mm` pada zona Asia/Jakarta (WIB). */
export function formatWibDate(date: Date): string {
  const parts = WIB_DATE_FORMAT.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}`;
}

/** `yyyymmdd` pada zona Asia/Jakarta. */
export function formatWibDateStamp(date: Date): string {
  return formatWibDate(date).slice(0, 10).replace(/-/g, "");
}

/** Slug judul untuk nama berkas; judul non-latin menjadi `acara`. */
export function slugifyTitle(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

  return slug || "acara";
}

/** `pendaftar-<slug-judul>-<yyyymmdd>.<ext>` (DESIGN_PLAN A-34). */
export function exportFilename(
  title: string,
  format: ExportFormat,
  now: Date,
): string {
  return `pendaftar-${slugifyTitle(title)}-${formatWibDateStamp(now)}.${format}`;
}

/** Bangun kepala kolom dan seluruh baris ekspor dari data A-31. */
export function buildExportTable(
  event: Pick<RegistrantEventRecord, "dynamicFormSchema">,
  records: RegistrantRecord[],
): ExportTable {
  const fields: DynamicFormField[] = event.dynamicFormSchema;

  const headers = [
    ...FIXED_EXPORT_HEADERS,
    ...fields.map((field) => field.label),
  ];

  const rows = records.map((record, index) => [
    String(index + 1),
    record.student.fullName,
    record.student.email,
    record.student.nim ?? "",
    REGISTRATION_STATUS_LABELS[record.status] ?? record.status,
    formatWibDate(record.registrationDate),
    record.decisionNote ?? "",
    ...fields.map((field) =>
      cellText(record.dynamicFormResponses[field.field]),
    ),
  ]);

  return { headers, rows };
}

/** Sel CSV RFC 4180; kutip bila memuat koma, kutip, atau baris baru. */
export function csvCell(value: string): string {
  const safe = sanitizeCell(value);

  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * CSV dialirkan per baris dengan BOM UTF-8 agar Excel membaca karakter
 * Indonesia dengan benar (A-34).
 */
export function buildCsvStream(table: ExportTable): Readable {
  function* chunks(): Generator<string> {
    yield `\uFEFF${table.headers.map(csvCell).join(",")}\r\n`;

    for (const row of table.rows) {
      yield `${row.map(csvCell).join(",")}\r\n`;
    }
  }

  return Readable.from(chunks(), { objectMode: false });
}

/**
 * XLSX dialirkan lewat `WorkbookWriter`. Sel selalu ditulis sebagai string
 * sehingga nilai berawalan `=` tidak pernah menjadi formula (S-16).
 */
export function buildXlsxStream(table: ExportTable): Readable {
  const stream = new PassThrough();
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream,
    useStyles: false,
    useSharedStrings: false,
  });
  const sheet = workbook.addWorksheet("Pendaftar");

  sheet.addRow(table.headers.map(sanitizeCell)).commit();

  for (const row of table.rows) {
    sheet.addRow(row.map(sanitizeCell)).commit();
  }

  void workbook.commit().catch((error: unknown) => {
    stream.destroy(error instanceof Error ? error : new Error(String(error)));
  });

  return stream;
}
