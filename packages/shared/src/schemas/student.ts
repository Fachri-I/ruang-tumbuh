import { z } from "zod";

const OptionalNimSchema = z
  .union([z.string().trim().max(50), z.null()])
  .optional()
  .transform((value) =>
    value === undefined
      ? undefined
      : value === null || value === ""
        ? null
        : value,
  );

export const UpdateStudentProfileRequestSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, "Nama tidak boleh kosong")
      .max(255)
      .optional(),
    nim: OptionalNimSchema,
  })
  .strict();
export type UpdateStudentProfileRequest = z.infer<
  typeof UpdateStudentProfileRequestSchema
>;
