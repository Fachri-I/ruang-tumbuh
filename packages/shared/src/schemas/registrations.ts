import { z } from "zod";
import {
  DynamicFormResponsesSchema,
  UuidSchema,
  paginationQuerySchema,
} from "./common.js";

export const STUDENT_REGISTRATION_FILTERS = [
  "PENDING",
  "REGISTERED",
  "REJECTED",
  "CANCELLED",
] as const;
export const StudentRegistrationFilterSchema = z.enum(
  STUDENT_REGISTRATION_FILTERS,
);
export type StudentRegistrationFilter = z.infer<
  typeof StudentRegistrationFilterSchema
>;

export const CreateRegistrationRequestSchema = z
  .object({
    dynamicFormResponses: DynamicFormResponsesSchema.optional(),
  })
  .strict();
export type CreateRegistrationRequest = z.infer<
  typeof CreateRegistrationRequestSchema
>;

export const StudentRegistrationListQuerySchema = paginationQuerySchema({
  defaultPageSize: 20,
  maxPageSize: 50,
}).extend({
  status: StudentRegistrationFilterSchema.optional(),
  eventId: UuidSchema.optional(),
});
export type StudentRegistrationListQuery = z.infer<
  typeof StudentRegistrationListQuerySchema
>;

export const RegistrationIdParamSchema = z
  .object({
    registrationId: UuidSchema,
  })
  .strict();
export type RegistrationIdParam = z.infer<typeof RegistrationIdParamSchema>;

export const OrganizerRegistrationParamSchema = z
  .object({
    eventId: UuidSchema,
    registrationId: UuidSchema,
  })
  .strict();
export type OrganizerRegistrationParam = z.infer<
  typeof OrganizerRegistrationParamSchema
>;

export const RegistrantListQuerySchema = paginationQuerySchema({
  defaultPageSize: 20,
  maxPageSize: 50,
}).extend({
  status: StudentRegistrationFilterSchema.optional(),
});
export type RegistrantListQuery = z.infer<typeof RegistrantListQuerySchema>;

export const RejectRegistrantRequestSchema = z
  .object({
    note: z
      .string()
      .trim()
      .max(1000, "Catatan maksimal 1.000 karakter")
      .optional(),
  })
  .strict();
export type RejectRegistrantRequest = z.infer<
  typeof RejectRegistrantRequestSchema
>;

export const EXPORT_FORMATS = ["csv", "xlsx"] as const;
export const ExportFormatSchema = z.enum(EXPORT_FORMATS);
export type ExportFormat = z.infer<typeof ExportFormatSchema>;

export const ExportRegistrantsQuerySchema = z
  .object({
    format: ExportFormatSchema,
    status: StudentRegistrationFilterSchema.optional(),
  })
  .strict();
export type ExportRegistrantsQuery = z.infer<
  typeof ExportRegistrantsQuerySchema
>;
