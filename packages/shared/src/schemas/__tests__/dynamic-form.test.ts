import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { buildResponsesSchema, type DynamicFormField } from "../../index.js";

function errorCodes(result: z.SafeParseReturnType<unknown, unknown>): string[] {
  if (result.success) return [];
  return result.error.issues.map((issue) => {
    const params = (issue as { params?: { errorCode?: string } }).params;
    return params?.errorCode ?? issue.code;
  });
}

function errorPaths(result: z.SafeParseReturnType<unknown, unknown>): string[] {
  if (result.success) return [];
  return result.error.issues.map((issue) => issue.path.join("."));
}

const fields: DynamicFormField[] = [
  { field: "nama", label: "Nama", type: "text", required: true, options: null },
  {
    field: "motivasi",
    label: "Motivasi",
    type: "textarea",
    required: false,
    options: null,
  },
  {
    field: "usia",
    label: "Usia",
    type: "number",
    required: true,
    options: null,
  },
  {
    field: "divisi",
    label: "Divisi",
    type: "dropdown",
    required: true,
    options: ["Acara", "Kreatif"],
  },
  {
    field: "setuju",
    label: "Setuju",
    type: "checkbox",
    required: true,
    options: null,
  },
  {
    field: "catatan",
    label: "Catatan",
    type: "text",
    required: false,
    options: null,
  },
];

const validAnswers = {
  nama: "Nabila",
  motivasi: "Ingin belajar",
  usia: 20,
  divisi: "Acara",
  setuju: true,
  catatan: "Tidak ada",
};

describe("buildResponsesSchema", () => {
  it("menerima jawaban lengkap dan memangkas teks", () => {
    const schema = buildResponsesSchema(fields);
    const result = schema.parse({
      ...validAnswers,
      nama: "  Nabila  ",
      motivasi: "  Ingin belajar  ",
    });

    expect(result).toEqual(validAnswers);
  });

  it("menerima field opsional yang dihilangkan atau null", () => {
    const schema = buildResponsesSchema(fields);
    const { motivasi, catatan, ...withoutOptional } = validAnswers;

    expect(schema.parse(withoutOptional)).toEqual(withoutOptional);
    expect(
      schema.parse({ ...withoutOptional, motivasi: null, catatan: null }),
    ).toEqual({ ...withoutOptional, motivasi: null, catatan: null });
  });

  it("menolak field wajib yang hilang atau kosong dengan ANSWER_INVALID", () => {
    const schema = buildResponsesSchema(fields);
    const { nama, ...withoutName } = validAnswers;

    const missing = schema.safeParse(withoutName);
    expect(errorCodes(missing)).toEqual(["ANSWER_INVALID"]);
    expect(errorPaths(missing)).toEqual(["nama"]);

    const blank = schema.safeParse({ ...validAnswers, nama: "   " });
    expect(errorCodes(blank)).toEqual(["ANSWER_INVALID"]);
    expect(errorPaths(blank)).toEqual(["nama"]);
  });

  it("menolak kunci asing dengan ANSWER_INVALID", () => {
    const schema = buildResponsesSchema(fields);
    const result = schema.safeParse({
      ...validAnswers,
      umur: 20,
      "nama.panggilan": "Nabila",
    });

    expect(errorCodes(result)).toEqual(["ANSWER_INVALID", "ANSWER_INVALID"]);
    expect(errorPaths(result)).toEqual(["umur", "nama.panggilan"]);
  });

  it("menolak tipe jawaban yang tidak sesuai", () => {
    const schema = buildResponsesSchema(fields);

    expect(errorCodes(schema.safeParse({ ...validAnswers, nama: 42 }))).toEqual(
      ["ANSWER_INVALID"],
    );
    expect(
      errorCodes(schema.safeParse({ ...validAnswers, usia: "20" })),
    ).toEqual(["ANSWER_INVALID"]);
    expect(
      errorCodes(schema.safeParse({ ...validAnswers, usia: Number.NaN })),
    ).toEqual(["ANSWER_INVALID"]);
    expect(
      errorCodes(schema.safeParse({ ...validAnswers, setuju: "ya" })),
    ).toEqual(["ANSWER_INVALID"]);
  });

  it("menerima angka nol untuk field number wajib", () => {
    const schema = buildResponsesSchema(fields);

    expect(schema.parse({ ...validAnswers, usia: 0 }).usia).toBe(0);
  });

  it("membatasi teks 255 dan textarea 2.000 karakter", () => {
    const schema = buildResponsesSchema(fields);

    expect(
      schema.safeParse({ ...validAnswers, nama: "x".repeat(255) }).success,
    ).toBe(true);
    expect(
      errorCodes(schema.safeParse({ ...validAnswers, nama: "x".repeat(256) })),
    ).toEqual(["ANSWER_INVALID"]);

    expect(
      schema.safeParse({ ...validAnswers, motivasi: "x".repeat(2000) }).success,
    ).toBe(true);
    expect(
      errorCodes(
        schema.safeParse({ ...validAnswers, motivasi: "x".repeat(2001) }),
      ),
    ).toEqual(["ANSWER_INVALID"]);
  });

  it("menerima teks kosong untuk field opsional", () => {
    const schema = buildResponsesSchema(fields);

    expect(schema.parse({ ...validAnswers, catatan: "   " }).catatan).toBe("");
  });

  it("hanya menerima opsi dropdown yang terdaftar", () => {
    const schema = buildResponsesSchema(fields);

    expect(
      errorCodes(schema.safeParse({ ...validAnswers, divisi: "Lainnya" })),
    ).toEqual(["ANSWER_INVALID"]);
    expect(
      errorCodes(schema.safeParse({ ...validAnswers, divisi: 1 })),
    ).toEqual(["ANSWER_INVALID"]);
  });

  it("mewajibkan checkbox wajib bernilai true", () => {
    const schema = buildResponsesSchema(fields);

    expect(
      errorCodes(schema.safeParse({ ...validAnswers, setuju: false })),
    ).toEqual(["ANSWER_INVALID"]);
  });

  it("menerima checkbox opsional bernilai false atau null", () => {
    const optionalCheckbox: DynamicFormField[] = [
      {
        field: "setuju",
        label: "Setuju",
        type: "checkbox",
        required: false,
        options: null,
      },
    ];
    const schema = buildResponsesSchema(optionalCheckbox);

    expect(schema.parse({ setuju: false })).toEqual({ setuju: false });
    expect(schema.parse({ setuju: null })).toEqual({ setuju: null });
    expect(schema.parse({})).toEqual({});
  });

  it("menerima objek kosong bila tidak ada field wajib", () => {
    const schema = buildResponsesSchema([
      {
        field: "catatan",
        label: "Catatan",
        type: "text",
        required: false,
        options: null,
      },
    ]);

    expect(schema.parse({})).toEqual({});
  });
});
