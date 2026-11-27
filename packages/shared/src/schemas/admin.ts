import { z } from "zod";
import { VERIFICATION_STATUS } from "../constants/enums.js";
import { LoginRequestSchema } from "./auth.js";
import { paginationQuerySchema } from "./common.js";

export const AdminLoginRequestSchema = LoginRequestSchema;
export type AdminLoginRequest = z.infer<typeof AdminLoginRequestSchema>;

export const VerificationQueueQuerySchema = paginationQuerySchema({
  defaultPageSize: 20,
  maxPageSize: 50,
}).extend({
  status: z.enum(VERIFICATION_STATUS).default("PENDING"),
});
export type VerificationQueueQuery = z.infer<
  typeof VerificationQueueQuerySchema
>;

export const VERIFICATION_DECISIONS = [
  "APPROVED",
  "REJECTED",
  "NEED_MORE_DOCS",
] as const;
export const VerificationDecisionSchema = z.enum(VERIFICATION_DECISIONS);
export type VerificationDecision = z.infer<typeof VerificationDecisionSchema>;

export const VerificationDecisionRequestSchema = z
  .object({
    decision: VerificationDecisionSchema,
    notes: z
      .string()
      .trim()
      .max(2000, "Catatan maksimal 2.000 karakter")
      .optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const notes = value.notes ?? "";

    if (
      (value.decision === "REJECTED" || value.decision === "NEED_MORE_DOCS") &&
      notes.length === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["notes"],
        message: "Catatan wajib diisi untuk keputusan ini",
        params: { errorCode: "NOTES_REQUIRED" },
      });
    }
  });
export type VerificationDecisionRequest = z.infer<
  typeof VerificationDecisionRequestSchema
>;

export const ANALYTICS_DAY_RANGES = [7, 30, 90] as const;

export const AnalyticsDailySignupsQuerySchema = z
  .object({
    days: z.coerce
      .number()
      .int()
      .refine(
        (value) => (ANALYTICS_DAY_RANGES as readonly number[]).includes(value),
        "Rentang hari harus 7, 30, atau 90",
      )
      .default(30),
  })
  .strict();
export type AnalyticsDailySignupsQuery = z.infer<
  typeof AnalyticsDailySignupsQuerySchema
>;
