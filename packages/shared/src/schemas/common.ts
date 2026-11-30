import { z } from "zod";

export const UuidSchema = z.string().uuid("ID harus berupa UUID");

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email wajib diisi")
  .max(255, "Email maksimal 255 karakter")
  .email("Format email tidak valid");

/**
 * Kebijakan kata sandi (3.8.1): 8 sampai 128 karakter, minimal satu huruf
 * besar, satu angka, dan satu karakter khusus.
 */
export const PasswordSchema = z
  .string()
  .min(8, "Kata sandi minimal 8 karakter")
  .max(128, "Kata sandi maksimal 128 karakter")
  .superRefine((value, ctx) => {
    const missing: string[] = [];
    if (!/[A-Z]/.test(value)) missing.push("huruf besar");
    if (!/\d/.test(value)) missing.push("angka");
    if (!/[^A-Za-z0-9]/.test(value)) missing.push("karakter khusus");

    if (missing.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Kata sandi harus memuat ${missing.join(", ")}.`,
        params: { errorCode: "PASSWORD_POLICY" },
      });
    }
  });

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

/**
 * Paginasi per endpoint. Nilai di luar batas ditolak (422) sesuai 3.8.1.
 */
export function paginationQuerySchema(options: {
  defaultPageSize: number;
  maxPageSize: number;
}) {
  return z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce
        .number()
        .int()
        .min(1)
        .max(options.maxPageSize)
        .default(options.defaultPageSize),
    })
    .strict();
}

export const PaginationMetaSchema = z.object({
  page: z.number().int(),
  pageSize: z.number().int(),
  totalItems: z.number().int(),
  totalPages: z.number().int(),
});
export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

export const ErrorDetailSchema = z.object({
  field: z.string().optional(),
  code: z.string(),
  message: z.string(),
});

export const ApiErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(ErrorDetailSchema).optional(),
    requestId: z.string().optional(),
  }),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

/**
 * Format dynamic form schema (3.8.3, maks 10 pertanyaan per acara)
 */
export const DYNAMIC_FORM_FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "dropdown",
  "checkbox",
  "password",
] as const;

export const DynamicFormFieldTypeSchema = z.enum(DYNAMIC_FORM_FIELD_TYPES);
export type DynamicFormFieldType = z.infer<typeof DynamicFormFieldTypeSchema>;

const DynamicFormFieldBaseSchema = z
  .object({
    field: z
      .string()
      .trim()
      .regex(
        /^[a-z][a-z0-9_]{0,39}$/,
        "Kunci field harus diawali huruf kecil dan hanya berisi huruf kecil, angka, atau garis bawah (maks 40 karakter)",
      ),
    label: z.string().trim().min(1, "Label wajib diisi").max(120),
    type: DynamicFormFieldTypeSchema,
    required: z.boolean().default(false),
    options: z
      .array(z.string().trim().min(1).max(80))
      .max(20)
      .nullish()
      .default(null),
  })
  .strict();

function refineDynamicFormField(
  field: z.infer<typeof DynamicFormFieldBaseSchema>,
  ctx: z.RefinementCtx,
): void {
  const options = field.options ?? null;

  if (field.type === "dropdown") {
    if (!options || options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Dropdown wajib memiliki 2 sampai 20 opsi",
        params: { errorCode: "FORM_SCHEMA_INVALID" },
      });
      return;
    }

    if (new Set(options).size !== options.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Opsi dropdown harus unik",
        params: { errorCode: "FORM_SCHEMA_INVALID" },
      });
    }
    return;
  }

  if (options !== null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["options"],
      message: "Opsi hanya boleh diisi untuk tipe dropdown",
      params: { errorCode: "FORM_SCHEMA_INVALID" },
    });
  }
}

export const DynamicFormFieldSchema = DynamicFormFieldBaseSchema.superRefine(
  refineDynamicFormField,
);
export type DynamicFormField = z.infer<typeof DynamicFormFieldSchema>;

export const DynamicFormSchemaArray = z
  .array(DynamicFormFieldSchema)
  .max(10, "Maksimal 10 pertanyaan dalam formulir")
  .superRefine((fields, ctx) => {
    const keys = fields.map((field) => field.field);
    if (new Set(keys).size !== keys.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Kunci field dalam formulir harus unik",
        params: { errorCode: "FORM_SCHEMA_INVALID" },
      });
    }
  });
export type DynamicFormSchema = z.infer<typeof DynamicFormSchemaArray>;

/**
 * Jawaban form dinamis: `{ "<field>": string | number | boolean | null }`.
 * Validasi terhadap skema acara dilakukan terpisah (buildResponsesSchema).
 */
export const DynamicFormResponsesSchema = z.record(
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
);
export type DynamicFormResponses = z.infer<typeof DynamicFormResponsesSchema>;

const RESPONSE_TEXT_LIMITS = {
  text: 255,
  textarea: 2000,
} as const;

function answerIssue(field: string, message: string): z.IssueData {
  return {
    code: z.ZodIssueCode.custom,
    path: [field],
    message,
    params: { errorCode: "ANSWER_INVALID" },
  };
}

/**
 * Membangun skema jawaban untuk satu acara dari `dynamicFormSchema` (3.8).
 *
 * - Field `required` wajib ada dan tidak kosong.
 * - Field opsional boleh dihilangkan atau `null`.
 * - Kunci yang tidak ada pada skema acara ditolak dengan `ANSWER_INVALID`.
 * - Teks di-`trim` sebelum disimpan; batasnya 255 (`text`) dan 2.000
 *   (`textarea`) karakter.
 * - `number` harus berupa angka berhingga, `dropdown` harus salah satu opsi,
 *   dan `checkbox` wajib `true` bila `required`.
 *
 * Jalur isu bersifat relatif terhadap objek jawaban (`path: [field]`); pemanggil
 * API menambahkan awalan `dynamicFormResponses` saat memetakan galat 422.
 */
export function buildResponsesSchema(fields: DynamicFormField[]) {
  const fieldsByKey = new Map(fields.map((field) => [field.field, field]));

  return z
    .record(z.unknown())
    .superRefine((responses, ctx) => {
      for (const key of Object.keys(responses)) {
        if (!fieldsByKey.has(key)) {
          ctx.addIssue(
            answerIssue(
              key,
              "Pertanyaan tidak dikenal pada formulir acara ini",
            ),
          );
        }
      }

      for (const field of fields) {
        const present = Object.prototype.hasOwnProperty.call(
          responses,
          field.field,
        );
        const value = present ? responses[field.field] : undefined;

        if (value === undefined || value === null) {
          if (field.required) {
            ctx.addIssue(answerIssue(field.field, "Wajib diisi"));
          }
          continue;
        }

        switch (field.type) {
          case "text":
          case "textarea": {
            if (typeof value !== "string") {
              ctx.addIssue(
                answerIssue(field.field, "Jawaban harus berupa teks"),
              );
              break;
            }

            const limit = RESPONSE_TEXT_LIMITS[field.type];
            if (field.required && value.trim().length === 0) {
              ctx.addIssue(answerIssue(field.field, "Wajib diisi"));
            } else if (value.trim().length > limit) {
              ctx.addIssue(
                answerIssue(
                  field.field,
                  `Jawaban maksimal ${limit.toLocaleString("id-ID")} karakter`,
                ),
              );
            }
            break;
          }
          case "number": {
            if (typeof value !== "number" || !Number.isFinite(value)) {
              ctx.addIssue(answerIssue(field.field, "Isi dengan angka"));
            }
            break;
          }
          case "dropdown": {
            if (
              typeof value !== "string" ||
              !(field.options ?? []).includes(value)
            ) {
              ctx.addIssue(
                answerIssue(field.field, "Pilih salah satu opsi yang tersedia"),
              );
            }
            break;
          }
          case "checkbox": {
            if (typeof value !== "boolean") {
              ctx.addIssue(
                answerIssue(field.field, "Jawaban harus berupa ya atau tidak"),
              );
            } else if (field.required && value !== true) {
              ctx.addIssue(answerIssue(field.field, "Wajib dicentang"));
            }
            break;
          }
        }
      }
    })
    .transform((responses) => {
      const normalized: DynamicFormResponses = {};

      for (const field of fields) {
        if (!Object.prototype.hasOwnProperty.call(responses, field.field)) {
          continue;
        }

        const value = responses[field.field];
        if (value === undefined) continue;

        normalized[field.field] =
          typeof value === "string"
            ? value.trim()
            : (value as string | number | boolean | null);
      }

      return normalized;
    });
}
