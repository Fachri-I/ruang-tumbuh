import ExcelJS from "exceljs";
import type { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import type {
  RegistrantEventRecord,
  RegistrantRecord,
} from "../../registrations/registrations.repository.js";
import {
  buildCsvStream,
  buildExportTable,
  buildXlsxStream,
  csvCell,
  exportFilename,
  FIXED_EXPORT_HEADERS,
  formatWibDate,
  sanitizeCell,
  slugifyTitle,
} from "../exports.formatter.js";

async function readStream(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];

  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string));
  }

  return Buffer.concat(chunks);
}

/** ExcelJS mendeklarasikan tipe `Buffer` sendiri; konversi hanya demi tipe. */
async function loadWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );

  return workbook;
}

function eventWithSchema(
  dynamicFormSchema: RegistrantEventRecord["dynamicFormSchema"],
): Pick<RegistrantEventRecord, "dynamicFormSchema"> {
  return { dynamicFormSchema };
}

function registrant(
  overrides: Partial<RegistrantRecord> = {},
): RegistrantRecord {
  return {
    id: "3f2a91bc-04d7-4a11-8f01-123456789abc",
    studentId: "11111111-1111-4111-8111-111111111111",
    status: "PENDING",
    registrationDate: new Date("2026-10-25T18:10:00.000Z"),
    cancelledAt: null,
    decidedAt: null,
    decisionNote: null,
    dynamicFormResponses: {},
    student: {
      fullName: "Nabila Rahma",
      email: "nabila.r@gmail.com",
      nim: "2206012345",
    },
    ...overrides,
  };
}

describe("exports formatter", () => {
  it("kepala kolom tetap diikuti label skema sesuai urutan", () => {
    const table = buildExportTable(
      eventWithSchema([
        {
          field: "alasan",
          label: "Alasan",
          type: "textarea",
          required: true,
          options: null,
        },
        {
          field: "setuju",
          label: "Setuju",
          type: "checkbox",
          required: false,
          options: null,
        },
      ]),
      [
        registrant({
          dynamicFormResponses: { alasan: "Belajar", setuju: true },
        }),
      ],
    );

    expect(table.headers).toEqual([
      ...FIXED_EXPORT_HEADERS,
      "Alasan",
      "Setuju",
    ]);
    expect(table.rows[0]).toEqual([
      "1",
      "Nabila Rahma",
      "nabila.r@gmail.com",
      "2206012345",
      "Menunggu",
      "2026-10-26 01:10",
      "",
      "Belajar",
      "Ya",
    ]);
  });

  it("acara tanpa skema tetap punya kepala kolom dan tanpa baris", () => {
    const table = buildExportTable(eventWithSchema([]), []);

    expect(table.headers).toEqual([...FIXED_EXPORT_HEADERS]);
    expect(table.rows).toEqual([]);
  });

  it("NIM kosong dan catatan seleksi kosong menjadi sel kosong", () => {
    const table = buildExportTable(eventWithSchema([]), [
      registrant({ student: { fullName: "Budi", email: "b@x.id", nim: null } }),
    ]);

    expect(table.rows[0]?.[3]).toBe("");
    expect(table.rows[0]?.[6]).toBe("");
  });

  it("formatWibDate memakai Asia/Jakarta dan format YYYY-MM-DD HH:mm", () => {
    expect(formatWibDate(new Date("2026-10-25T18:10:00.000Z"))).toBe(
      "2026-10-26 01:10",
    );
    expect(formatWibDate(new Date("2026-01-01T16:59:00.000Z"))).toBe(
      "2026-01-01 23:59",
    );
  });

  it("sanitizeCell mengawali sel formula dengan apostrof", () => {
    for (const value of ["=1+1", "+SUM(A1)", "-2", "@user", "\ttab", "\rcr"]) {
      expect(sanitizeCell(value)).toBe(`'${value}`);
    }

    expect(sanitizeCell("teks biasa")).toBe("teks biasa");
    expect(sanitizeCell("a=b")).toBe("a=b");
  });

  it("csvCell mengutip koma, kutip, dan baris baru", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('kata "kutip"')).toBe('"kata ""kutip"""');
    expect(csvCell("baris\nbaru")).toBe('"baris\nbaru"');
    expect(csvCell('=HYPERLINK("http://x")')).toBe(
      '"\'=HYPERLINK(""http://x"")"',
    );
  });

  it("CSV memakai BOM UTF-8, CRLF, dan mengamankan formula", async () => {
    const table = buildExportTable(
      eventWithSchema([
        {
          field: "alasan",
          label: "Alasan",
          type: "text",
          required: false,
          options: null,
        },
      ]),
      [
        registrant({
          dynamicFormResponses: { alasan: '=HYPERLINK("http://jahat")' },
        }),
      ],
    );

    const buffer = await readStream(buildCsvStream(table));
    const text = buffer.toString("utf8");

    expect(buffer[0]).toBe(0xef);
    expect(buffer[1]).toBe(0xbb);
    expect(buffer[2]).toBe(0xbf);
    expect(text.startsWith("\uFEFFNo,Nama,Email,NIM,Status")).toBe(true);
    expect(text).toContain("\r\n");
    expect(text).toContain('"\'=HYPERLINK(""http://jahat"")"');
    expect(text.endsWith("\r\n")).toBe(true);
  });

  it("XLSX menulis sel sebagai string, bukan formula", async () => {
    const table = buildExportTable(
      eventWithSchema([
        {
          field: "alasan",
          label: "Alasan",
          type: "text",
          required: false,
          options: null,
        },
      ]),
      [
        registrant({
          status: "REJECTED",
          decisionNote: "Kuota terbatas.",
          dynamicFormResponses: { alasan: "=1+1" },
        }),
      ],
    );

    const buffer = await readStream(buildXlsxStream(table));
    const workbook = await loadWorkbook(buffer);
    const sheet = workbook.getWorksheet("Pendaftar");

    expect(sheet).toBeDefined();
    expect(sheet!.getCell(1, 1).value).toBe("No");
    expect(sheet!.getCell(1, 8).value).toBe("Alasan");
    expect(sheet!.getCell(2, 2).value).toBe("Nabila Rahma");
    expect(sheet!.getCell(2, 5).value).toBe("Ditolak");
    expect(sheet!.getCell(2, 7).value).toBe("Kuota terbatas.");
    expect(sheet!.getCell(2, 8).value).toBe("'=1+1");
    expect(sheet!.getCell(2, 8).type).toBe(ExcelJS.ValueType.String);
    expect(sheet!.getCell(2, 8).formula).toBeUndefined();
  });

  it("nama berkas memakai slug judul dan tanggal WIB", () => {
    expect(slugifyTitle("Seminar Karier & Beasiswa 2026!")).toBe(
      "seminar-karier-beasiswa-2026",
    );
    expect(slugifyTitle("!!!")).toBe("acara");

    expect(
      exportFilename(
        "Seminar Karier",
        "csv",
        new Date("2026-11-10T17:30:00.000Z"),
      ),
    ).toBe("pendaftar-seminar-karier-20261111.csv");
  });
});
