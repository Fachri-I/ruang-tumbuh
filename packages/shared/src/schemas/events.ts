import { z } from "zod";
import { EVENT_CATEGORY } from "../constants/enums.js";
import { ORGANIZER_EVENT_TABS } from "../domain/display-status.js";
import {
  DynamicFormSchemaArray,
  UuidSchema,
  paginationQuerySchema,
} from "./common.js";

export const EventIdParamSchema = z
  .object({
    eventId: UuidSchema,
  })
  .strict();
export type EventIdParam = z.infer<typeof EventIdParamSchema>;

export const PublicEventListQuerySchema = paginationQuerySchema({
  defaultPageSize: 12,
  maxPageSize: 24,
});
export type PublicEventListQuery = z.infer<typeof PublicEventListQuerySchema>;

export const OrganizerEventTabSchema = z.enum(ORGANIZER_EVENT_TABS);

export const OrganizerEventListQuerySchema = paginationQuerySchema({
  defaultPageSize: 20,
  maxPageSize: 50,
}).extend({
  tab: OrganizerEventTabSchema.optional(),
});
export type OrganizerEventListQuery = z.infer<
  typeof OrganizerEventListQuerySchema
>;

const EventTitleSchema = z
  .string()
  .trim()
  .min(1, "Judul wajib diisi")
  .max(255, "Judul maksimal 255 karakter");
const EventLocationSchema = z
  .string()
  .trim()
  .min(1, "Lokasi wajib diisi")
  .max(255, "Lokasi maksimal 255 karakter");
const EventDescriptionSchema = z
  .string()
  .trim()
  .max(10000, "Deskripsi maksimal 10.000 karakter");
const PosterKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(512, "Kunci poster maksimal 512 karakter");
const EventDateSchema = z.coerce.date({
  invalid_type_error: "Tanggal acara tidak valid",
});
const RegistrationDeadlineSchema = z.coerce.date({
  invalid_type_error: "Batas pendaftaran tidak valid",
});
const MaxQuotaSchema = z.coerce
  .number()
  .int("Kuota harus bilangan bulat")
  .min(1, "Kuota minimal 1")
  .max(100000, "Kuota maksimal 100.000");

/**
 * A-25 membuat draf. Hanya `title` yang wajib; field lain boleh menyusul
 * lewat A-27 (D-10).
 */
export const CreateEventRequestSchema = z
  .object({
    title: EventTitleSchema,
    category: z.enum(EVENT_CATEGORY).nullish(),
    location: EventLocationSchema.nullish(),
    description: EventDescriptionSchema.nullish(),
    posterKey: PosterKeySchema.nullish(),
    eventDate: EventDateSchema.nullish(),
    registrationDeadline: RegistrationDeadlineSchema.nullish(),
    maxQuota: MaxQuotaSchema.nullish(),
    requiresSelection: z.boolean().default(false),
    dynamicFormSchema: DynamicFormSchemaArray.default([]),
  })
  .strict()
  .superRefine((value, ctx) => {
    const now = new Date();

    if (value.eventDate && value.eventDate.getTime() <= now.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["eventDate"],
        message: "Tanggal acara harus di masa depan",
        params: { errorCode: "DATE_IN_PAST" },
      });
    }

    if (
      value.eventDate &&
      value.registrationDeadline &&
      value.registrationDeadline.getTime() > value.eventDate.getTime()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["registrationDeadline"],
        message: "Batas pendaftaran tidak boleh melewati tanggal acara",
        params: { errorCode: "DEADLINE_AFTER_EVENT" },
      });
    }
  });
export type CreateEventRequest = z.infer<typeof CreateEventRequestSchema>;

/**
 * A-27 hanya mengubah field yang dikirim (JSON merge). Pada DRAFT, `null`
 * mengosongkan field opsional.
 */
export const UpdateEventRequestSchema = z
  .object({
    title: EventTitleSchema.optional(),
    category: z.enum(EVENT_CATEGORY).nullish(),
    location: EventLocationSchema.nullish(),
    description: EventDescriptionSchema.nullish(),
    posterKey: PosterKeySchema.nullish(),
    eventDate: EventDateSchema.nullish(),
    registrationDeadline: RegistrationDeadlineSchema.nullish(),
    maxQuota: MaxQuotaSchema.nullish(),
    requiresSelection: z.boolean().optional(),
    dynamicFormSchema: DynamicFormSchemaArray.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      value.eventDate &&
      value.registrationDeadline &&
      value.registrationDeadline.getTime() > value.eventDate.getTime()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["registrationDeadline"],
        message: "Batas pendaftaran tidak boleh melewati tanggal acara",
        params: { errorCode: "DEADLINE_AFTER_EVENT" },
      });
    }
  });
export type UpdateEventRequest = z.infer<typeof UpdateEventRequestSchema>;

export const CancelEventRequestSchema = z
  .object({
    reason: z.string().trim().max(1000, "Alasan maksimal 1.000 karakter"),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.reason.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Alasan pembatalan wajib diisi",
        params: { errorCode: "NOTES_REQUIRED" },
      });
    }
  });
export type CancelEventRequest = z.infer<typeof CancelEventRequestSchema>;

/* -------------------------------------------------------------------------
 * Skema form P-13 (FRONTEND 8.2). Nilai memakai bentuk API: tanggal `Date`,
 * kuota `number`, dan teks opsional `null`. Wizard mengubah nilai input
 * (`datetime-local`, string kuota) sebelum memanggil skema ini.
 * ---------------------------------------------------------------------- */

/** Kategori acara untuk pemilih P-13 (FRONTEND 8.2 `categoryEnum`). */
export const categoryEnum = z.enum(EVENT_CATEGORY);

/**
 * Langkah 1 P-13: hanya `title` wajib; kategori sampai poster boleh menyusul
 * lewat A-27 (D-10).
 */
export const eventStep1Schema = z
  .object({
    title: EventTitleSchema,
    category: categoryEnum.nullish(),
    location: EventLocationSchema.nullish(),
    description: EventDescriptionSchema.nullish(),
    posterKey: PosterKeySchema.nullish(),
  })
  .strict();
export type EventStep1Values = z.infer<typeof eventStep1Schema>;

function addDeadlineAfterEventIssue(
  value: { eventDate?: Date | null; registrationDeadline?: Date | null },
  ctx: z.RefinementCtx,
): void {
  if (
    value.eventDate &&
    value.registrationDeadline &&
    value.registrationDeadline.getTime() > value.eventDate.getTime()
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["registrationDeadline"],
      message: "Batas pendaftaran tidak boleh melewati tanggal acara",
      params: { errorCode: "DEADLINE_AFTER_EVENT" },
    });
  }
}

/**
 * Langkah 2 P-13: jadwal dan kuota. Tanggal lampau tidak ditolak di sini agar
 * acara terbit yang batas pendaftarannya sudah lewat tetap dapat diubah; API
 * memeriksa `DATE_IN_PAST` hanya untuk tanggal yang berubah.
 */
export const eventStep2Schema = z
  .object({
    eventDate: EventDateSchema.nullish(),
    registrationDeadline: RegistrationDeadlineSchema.nullish(),
    maxQuota: MaxQuotaSchema.nullish(),
    requiresSelection: z.boolean().default(false),
  })
  .strict()
  .superRefine(addDeadlineAfterEventIssue);
export type EventStep2Values = z.infer<typeof eventStep2Schema>;

/**
 * Langkah 4 P-13: seluruh field wajib terisi dan tanggal masih di masa depan
 * sebelum A-28 dipanggil. Kode galat mengikuti A-28 (`EVENT_INCOMPLETE`,
 * `DATE_IN_PAST`, `DEADLINE_AFTER_EVENT`) agar dapat dipetakan ke langkah.
 */
const PublishCategorySchema = z.enum(EVENT_CATEGORY, {
  errorMap: () => ({ message: "Kategori acara wajib dipilih" }),
});
const PublishLocationSchema = z
  .string({
    required_error: "Lokasi acara wajib diisi",
    invalid_type_error: "Lokasi acara wajib diisi",
  })
  .trim()
  .min(1, "Lokasi acara wajib diisi")
  .max(255, "Lokasi maksimal 255 karakter");
const PublishDescriptionSchema = z
  .string({
    required_error: "Deskripsi acara wajib diisi",
    invalid_type_error: "Deskripsi acara wajib diisi",
  })
  .trim()
  .min(1, "Deskripsi acara wajib diisi")
  .max(10000, "Deskripsi maksimal 10.000 karakter");
const PublishDateSchema = z.date({
  required_error: "Tanggal acara wajib diisi",
  invalid_type_error: "Tanggal acara wajib diisi",
});
const PublishQuotaSchema = z
  .number({
    required_error: "Kuota acara wajib diisi",
    invalid_type_error: "Kuota acara wajib diisi",
  })
  .int("Kuota harus bilangan bulat")
  .min(1, "Kuota minimal 1")
  .max(100000, "Kuota maksimal 100.000");

export const eventPublishSchema = z
  .object({
    title: EventTitleSchema,
    category: PublishCategorySchema,
    location: PublishLocationSchema,
    description: PublishDescriptionSchema,
    posterKey: PosterKeySchema.nullish(),
    eventDate: PublishDateSchema,
    registrationDeadline: PublishDateSchema,
    maxQuota: PublishQuotaSchema,
    requiresSelection: z.boolean().default(false),
    dynamicFormSchema: DynamicFormSchemaArray.default([]),
  })
  .strict()
  .superRefine((value, ctx) => {
    const now = new Date();

    if (value.eventDate.getTime() <= now.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["eventDate"],
        message: "Tanggal acara harus di masa depan",
        params: { errorCode: "DATE_IN_PAST" },
      });
    }

    if (value.registrationDeadline.getTime() <= now.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["registrationDeadline"],
        message: "Batas pendaftaran harus di masa depan",
        params: { errorCode: "DATE_IN_PAST" },
      });
    }

    addDeadlineAfterEventIssue(value, ctx);
  });
export type EventPublishValues = z.infer<typeof eventPublishSchema>;

/** Draf pertama P-13 memakai body A-25 (hanya `title` wajib). */
export const eventDraftSchema = CreateEventRequestSchema;
export type EventDraftValues = z.infer<typeof eventDraftSchema>;
