import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  CancelEventRequestSchema,
  ChangePasswordRequestSchema,
  CreateEventRequestSchema,
  CreateRegistrationRequestSchema,
  DynamicFormSchemaArray,
  ExportRegistrantsQuerySchema,
  AnalyticsDailySignupsQuerySchema,
  OrganizerEventListQuerySchema,
  OrganizerSignupRequestSchema,
  PresignUploadRequestSchema,
  PublicEventListQuerySchema,
  RejectRegistrantRequestSchema,
  StudentRegistrationListQuerySchema,
  StudentSignupFormSchema,
  StudentSignupRequestSchema,
  SubmitVerificationRequestSchema,
  UpdateEventRequestSchema,
  UpdateStudentProfileRequestSchema,
  VerificationDecisionRequestSchema,
  VerificationQueueQuerySchema,
} from "../../index.js";

function errorCodes(result: z.SafeParseReturnType<unknown, unknown>): string[] {
  if (result.success) return [];
  return result.error.issues.map((issue) => {
    const params = (issue as { params?: { errorCode?: string } }).params;
    return params?.errorCode ?? issue.code;
  });
}

describe("skema autentikasi", () => {
  it("menormalkan email dan mengosongkan NIM kosong menjadi null", () => {
    const result = StudentSignupRequestSchema.parse({
      fullName: "  Nabila Rahma  ",
      email: "  Nabila.R@Gmail.com ",
      nim: "  ",
      password: "Tumbuh#2026",
    });

    expect(result.email).toBe("nabila.r@gmail.com");
    expect(result.fullName).toBe("Nabila Rahma");
    expect(result.nim).toBeNull();
  });

  it("menerima NIM yang tidak dikirim", () => {
    const result = StudentSignupRequestSchema.parse({
      fullName: "Nabila",
      email: "nabila@example.com",
      password: "Tumbuh#2026",
    });

    expect(result.nim).toBeUndefined();
  });

  it.each([
    ["pendek", "Tumbuh#"],
    ["tanpa huruf besar", "tumbuh#2026"],
    ["tanpa angka", "Tumbuh#besok"],
    ["tanpa karakter khusus", "Tumbuh2026"],
  ])("menolak kata sandi %s", (_label, password) => {
    const result = StudentSignupRequestSchema.safeParse({
      fullName: "Nabila",
      email: "nabila@example.com",
      password,
    });

    expect(result.success).toBe(false);
  });

  it("menandai pelanggaran kebijakan kata sandi", () => {
    const result = StudentSignupRequestSchema.safeParse({
      fullName: "Nabila",
      email: "nabila@example.com",
      password: "tumbuh#2026",
    });

    expect(errorCodes(result)).toContain("PASSWORD_POLICY");
  });

  it("menolak field tak dikenal", () => {
    const result = StudentSignupRequestSchema.safeParse({
      fullName: "Nabila",
      email: "nabila@example.com",
      password: "Tumbuh#2026",
      role: "SUPER_ADMIN",
    });

    expect(result.success).toBe(false);
  });

  it("menolak konfirmasi kata sandi yang berbeda", () => {
    const result = StudentSignupFormSchema.safeParse({
      fullName: "Nabila",
      email: "nabila@example.com",
      password: "Tumbuh#2026",
      passwordConfirm: "Tumbuh#2027",
    });

    expect(errorCodes(result)).toContain("PASSWORD_MISMATCH");
  });

  it("menolak domain email publik untuk penyelenggara", () => {
    const result = OrganizerSignupRequestSchema.safeParse({
      name: "HIMTI",
      email: "himti@gmail.com",
      password: "Tumbuh#2026",
    });

    expect(errorCodes(result)).toContain("EMAIL_DOMAIN_NOT_ALLOWED");
  });

  it.each([
    "himti@walisongo.ac.id",
    "himti@students.undip.ac.id",
    "himti@kampus.example.or.id",
  ])("menerima domain non-publik %s", (email) => {
    const result = OrganizerSignupRequestSchema.safeParse({
      name: "HIMTI",
      email,
      password: "Tumbuh#2026",
    });

    expect(result.success).toBe(true);
  });

  it("menolak kata sandi baru yang sama dengan yang lama", () => {
    const result = ChangePasswordRequestSchema.safeParse({
      currentPassword: "Tumbuh#2026",
      newPassword: "Tumbuh#2026",
    });

    expect(errorCodes(result)).toContain("PASSWORD_POLICY");
  });
});

describe("skema form dinamis", () => {
  it("menerima field teks sederhana", () => {
    const result = DynamicFormSchemaArray.parse([
      {
        field: "motivasi",
        label: "Alasan mengikuti",
        type: "textarea",
        required: true,
        options: null,
      },
    ]);

    expect(result).toHaveLength(1);
    expect(result[0]?.required).toBe(true);
    expect(result[0]?.options).toBeNull();
  });

  it("menolak kunci field dengan huruf besar", () => {
    const result = DynamicFormSchemaArray.safeParse([
      { field: "Motivasi", label: "Alasan", type: "text", required: false },
    ]);

    expect(result.success).toBe(false);
  });

  it("mewajibkan dropdown memiliki minimal 2 opsi", () => {
    const result = DynamicFormSchemaArray.safeParse([
      {
        field: "divisi",
        label: "Divisi",
        type: "dropdown",
        required: true,
        options: ["Acara"],
      },
    ]);

    expect(errorCodes(result)).toContain("FORM_SCHEMA_INVALID");
  });

  it("menolak opsi pada tipe selain dropdown", () => {
    const result = DynamicFormSchemaArray.safeParse([
      {
        field: "nama",
        label: "Nama",
        type: "text",
        required: true,
        options: ["A", "B"],
      },
    ]);

    expect(errorCodes(result)).toContain("FORM_SCHEMA_INVALID");
  });

  it("menolak opsi dropdown yang duplikat", () => {
    const result = DynamicFormSchemaArray.safeParse([
      {
        field: "divisi",
        label: "Divisi",
        type: "dropdown",
        required: true,
        options: ["Acara", "Acara"],
      },
    ]);

    expect(errorCodes(result)).toContain("FORM_SCHEMA_INVALID");
  });

  it("menolak lebih dari 10 pertanyaan", () => {
    const fields = Array.from({ length: 11 }, (_, index) => ({
      field: `pertanyaan_${index}`,
      label: `Pertanyaan ${index}`,
      type: "text" as const,
      required: false,
    }));

    expect(DynamicFormSchemaArray.safeParse(fields).success).toBe(false);
  });

  it("menolak kunci field ganda", () => {
    const fields = [
      { field: "sama", label: "Satu", type: "text" as const },
      { field: "sama", label: "Dua", type: "text" as const },
    ];

    expect(errorCodes(DynamicFormSchemaArray.safeParse(fields))).toContain(
      "FORM_SCHEMA_INVALID",
    );
  });
});

describe("skema acara", () => {
  it("membuat draf hanya dengan judul", () => {
    const result = CreateEventRequestSchema.parse({ title: "Seminar" });

    expect(result.dynamicFormSchema).toEqual([]);
    expect(result.requiresSelection).toBe(false);
  });

  it("menolak batas pendaftaran setelah tanggal acara", () => {
    const result = CreateEventRequestSchema.safeParse({
      title: "Seminar",
      eventDate: "2026-12-10T00:00:00.000Z",
      registrationDeadline: "2026-12-11T00:00:00.000Z",
    });

    expect(errorCodes(result)).toContain("DEADLINE_AFTER_EVENT");
  });

  it("menolak tanggal acara di masa lalu", () => {
    const result = CreateEventRequestSchema.safeParse({
      title: "Seminar",
      eventDate: "2020-01-01T00:00:00.000Z",
    });

    expect(errorCodes(result)).toContain("DATE_IN_PAST");
  });

  it("menolak kuota di luar batas", () => {
    expect(
      CreateEventRequestSchema.safeParse({ title: "Seminar", maxQuota: 0 })
        .success,
    ).toBe(false);
    expect(
      CreateEventRequestSchema.safeParse({ title: "Seminar", maxQuota: 100001 })
        .success,
    ).toBe(false);
  });

  it("mengizinkan null untuk mengosongkan field saat mengubah draf", () => {
    const result = UpdateEventRequestSchema.parse({
      location: null,
      maxQuota: null,
    });

    expect(result.location).toBeNull();
    expect(result.maxQuota).toBeNull();
  });

  it("menolak judul kosong saat mengubah acara", () => {
    expect(UpdateEventRequestSchema.safeParse({ title: "   " }).success).toBe(
      false,
    );
  });

  it("mewajibkan alasan pembatalan", () => {
    const result = CancelEventRequestSchema.safeParse({ reason: "   " });

    expect(errorCodes(result)).toContain("NOTES_REQUIRED");
  });

  it("memakai batas paginasi katalog 12 dan maks 24", () => {
    expect(PublicEventListQuerySchema.parse({})).toEqual({
      page: 1,
      pageSize: 12,
    });

    expect(
      PublicEventListQuerySchema.safeParse({ pageSize: "25" }).success,
    ).toBe(false);
  });

  it("menerima tab daftar penyelenggara yang dikenal", () => {
    expect(OrganizerEventListQuerySchema.parse({ tab: "open" })).toMatchObject({
      tab: "open",
      page: 1,
      pageSize: 20,
    });

    expect(
      OrganizerEventListQuerySchema.safeParse({ tab: "archived" }).success,
    ).toBe(false);
  });
});

describe("skema pendaftaran", () => {
  it("menerima permintaan tanpa jawaban form", () => {
    expect(CreateRegistrationRequestSchema.parse({})).toEqual({});
  });

  it("menerima jawaban form dengan tipe primitif", () => {
    const result = CreateRegistrationRequestSchema.parse({
      dynamicFormResponses: {
        motivasi: "Ingin belajar",
        usia: 20,
        setuju: true,
        catatan: null,
      },
    });

    expect(result.dynamicFormResponses).toEqual({
      motivasi: "Ingin belajar",
      usia: 20,
      setuju: true,
      catatan: null,
    });
  });

  it("hanya menerima filter status yang tercantum", () => {
    expect(
      StudentRegistrationListQuerySchema.safeParse({ status: "ATTENDED" })
        .success,
    ).toBe(false);
    expect(
      StudentRegistrationListQuerySchema.parse({ status: "REGISTERED" }).status,
    ).toBe("REGISTERED");
  });

  it("mewajibkan format ekspor", () => {
    expect(
      ExportRegistrantsQuerySchema.safeParse({ format: "pdf" }).success,
    ).toBe(false);
    expect(ExportRegistrantsQuerySchema.parse({ format: "xlsx" })).toEqual({
      format: "xlsx",
    });
  });

  it("membatasi catatan penolakan 1.000 karakter", () => {
    expect(
      RejectRegistrantRequestSchema.safeParse({ note: "x".repeat(1001) })
        .success,
    ).toBe(false);
  });
});

describe("skema verifikasi dan unggahan", () => {
  const validDocument = {
    objectKey: "legal-documents/org/berkas.pdf",
    originalFilename: "berkas.pdf",
    mimeType: "application/pdf",
    sizeBytes: 1024,
  };

  it("menerima 1 sampai 5 dokumen", () => {
    expect(
      SubmitVerificationRequestSchema.parse({ documents: [validDocument] })
        .documents,
    ).toHaveLength(1);
  });

  it("menolak daftar dokumen kosong atau lebih dari 5", () => {
    expect(
      SubmitVerificationRequestSchema.safeParse({ documents: [] }).success,
    ).toBe(false);
    expect(
      SubmitVerificationRequestSchema.safeParse({
        documents: Array.from({ length: 6 }, () => validDocument),
      }).success,
    ).toBe(false);
  });

  it("menolak tipe dokumen yang tidak diizinkan", () => {
    const result = SubmitVerificationRequestSchema.safeParse({
      documents: [{ ...validDocument, mimeType: "text/plain" }],
    });

    expect(errorCodes(result)).toContain("FILE_TYPE_NOT_ALLOWED");
  });

  it("menolak ukuran dokumen 0 atau lebih dari 5 MB", () => {
    expect(
      errorCodes(
        SubmitVerificationRequestSchema.safeParse({
          documents: [{ ...validDocument, sizeBytes: 0 }],
        }),
      ),
    ).toContain("FILE_TOO_LARGE");

    expect(
      errorCodes(
        SubmitVerificationRequestSchema.safeParse({
          documents: [{ ...validDocument, sizeBytes: 5 * 1024 * 1024 + 1 }],
        }),
      ),
    ).toContain("FILE_TOO_LARGE");
  });

  it("menerapkan batas poster 2 MB dan tipe gambar", () => {
    expect(
      PresignUploadRequestSchema.parse({
        purpose: "POSTER",
        filename: "poster.webp",
        mimeType: "image/webp",
        sizeBytes: 2 * 1024 * 1024,
      }).purpose,
    ).toBe("POSTER");

    expect(
      errorCodes(
        PresignUploadRequestSchema.safeParse({
          purpose: "POSTER",
          filename: "poster.pdf",
          mimeType: "application/pdf",
          sizeBytes: 1024,
        }),
      ),
    ).toContain("FILE_TYPE_NOT_ALLOWED");

    expect(
      errorCodes(
        PresignUploadRequestSchema.safeParse({
          purpose: "POSTER",
          filename: "poster.png",
          mimeType: "image/png",
          sizeBytes: 2 * 1024 * 1024 + 1,
        }),
      ),
    ).toContain("FILE_TOO_LARGE");
  });
});

describe("skema admin", () => {
  it("memakai status PENDING sebagai default antrean", () => {
    expect(VerificationQueueQuerySchema.parse({})).toMatchObject({
      status: "PENDING",
      page: 1,
      pageSize: 20,
    });
  });

  it("mewajibkan catatan untuk keputusan REJECTED dan NEED_MORE_DOCS", () => {
    expect(
      errorCodes(
        VerificationDecisionRequestSchema.safeParse({ decision: "REJECTED" }),
      ),
    ).toContain("NOTES_REQUIRED");

    expect(
      VerificationDecisionRequestSchema.safeParse({
        decision: "NEED_MORE_DOCS",
        notes: "Mohon unggah SK terbaru",
      }).success,
    ).toBe(true);
  });

  it("mengizinkan APPROVED tanpa catatan", () => {
    expect(
      VerificationDecisionRequestSchema.parse({ decision: "APPROVED" })
        .decision,
    ).toBe("APPROVED");
  });

  it("menolak catatan keputusan lebih dari 2.000 karakter", () => {
    expect(
      VerificationDecisionRequestSchema.safeParse({
        decision: "APPROVED",
        notes: "x".repeat(2001),
      }).success,
    ).toBe(false);
  });

  it("membatasi rentang hari analitik", () => {
    expect(AnalyticsDailySignupsQuerySchema.parse({})).toEqual({ days: 30 });
    expect(AnalyticsDailySignupsQuerySchema.parse({ days: "90" })).toEqual({
      days: 90,
    });
    expect(
      AnalyticsDailySignupsQuerySchema.safeParse({ days: 15 }).success,
    ).toBe(false);
  });
});

describe("skema profil mahasiswa", () => {
  it("menerima nim null dan string kosong sebagai penghapusan", () => {
    expect(
      UpdateStudentProfileRequestSchema.parse({ nim: null }).nim,
    ).toBeNull();
    expect(UpdateStudentProfileRequestSchema.parse({ nim: "" }).nim).toBeNull();
  });

  it("menolak email pada perubahan profil", () => {
    expect(
      UpdateStudentProfileRequestSchema.safeParse({ email: "baru@example.com" })
        .success,
    ).toBe(false);
  });
});
