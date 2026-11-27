import { z } from "zod";
import { ACCOUNT_ROLE } from "../constants/enums.js";
import type { DisplayVerificationState } from "../domain/display-status.js";
import { isAllowedOrganizerEmail } from "../constants/email-domains.js";
import { EmailSchema, PasswordSchema, UuidSchema } from "./common.js";

/**
 * Objek bersama `Account` (DESIGN_PLAN 3.8.3) untuk A-05, A-07, dan A-37.
 * `verificationState` hanya terisi untuk `ORGANIZER`; nilainya memakai status
 * tampilan (`NOT_SUBMITTED` bukan nilai enum database).
 */
const DISPLAY_VERIFICATION_STATES = [
  "NOT_SUBMITTED",
  "PENDING",
  "NEED_MORE_DOCS",
  "REJECTED",
  "APPROVED",
] as const satisfies readonly DisplayVerificationState[];

export const AccountSchema = z.object({
  id: UuidSchema,
  accountType: z.enum(["STUDENT", "ORGANIZER", "ADMIN"]),
  role: z.enum(ACCOUNT_ROLE),
  email: EmailSchema,
  displayName: z.string().min(1),
  emailVerified: z.boolean(),
  verificationState: z.enum(DISPLAY_VERIFICATION_STATES).nullable(),
  homePath: z.string().startsWith("/"),
});
export type Account = z.infer<typeof AccountSchema>;

const TokenSchema = z.string().trim().min(1).max(512);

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

const studentSignupBaseSchema = z
  .object({
    fullName: z.string().trim().min(1, "Nama wajib diisi").max(255),
    email: EmailSchema,
    nim: OptionalNimSchema,
    password: PasswordSchema,
  })
  .strict();

export const StudentSignupRequestSchema = studentSignupBaseSchema;
export type StudentSignupRequest = z.infer<typeof StudentSignupRequestSchema>;

/**
 * Varian form dengan konfirmasi kata sandi. Konfirmasi hanya divalidasi di
 * Frontend, tetapi skema bersama menyediakannya (A-01).
 */
export const StudentSignupFormSchema = studentSignupBaseSchema
  .extend({
    passwordConfirm: z.string().min(1, "Konfirmasi kata sandi wajib diisi"),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.passwordConfirm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["passwordConfirm"],
        message: "Konfirmasi kata sandi tidak cocok",
        params: { errorCode: "PASSWORD_MISMATCH" },
      });
    }
  });
export type StudentSignupForm = z.infer<typeof StudentSignupFormSchema>;

const organizerSignupBaseSchema = z
  .object({
    name: z.string().trim().min(1, "Nama organisasi wajib diisi").max(255),
    email: EmailSchema,
    password: PasswordSchema,
  })
  .strict();

function refineOrganizerEmail(
  value: { email: string },
  ctx: z.RefinementCtx,
): void {
  if (!isAllowedOrganizerEmail(value.email)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["email"],
      message:
        "Email penyelenggara tidak boleh memakai domain email publik. Gunakan email institusi.",
      params: { errorCode: "EMAIL_DOMAIN_NOT_ALLOWED" },
    });
  }
}

export const OrganizerSignupRequestSchema =
  organizerSignupBaseSchema.superRefine(refineOrganizerEmail);
export type OrganizerSignupRequest = z.infer<
  typeof OrganizerSignupRequestSchema
>;

export const OrganizerSignupFormSchema = organizerSignupBaseSchema
  .extend({
    passwordConfirm: z.string().min(1, "Konfirmasi kata sandi wajib diisi"),
  })
  .superRefine((value, ctx) => {
    refineOrganizerEmail(value, ctx);
    if (value.password !== value.passwordConfirm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["passwordConfirm"],
        message: "Konfirmasi kata sandi tidak cocok",
        params: { errorCode: "PASSWORD_MISMATCH" },
      });
    }
  });
export type OrganizerSignupForm = z.infer<typeof OrganizerSignupFormSchema>;

export const VerifyEmailRequestSchema = z
  .object({
    token: TokenSchema,
  })
  .strict();
export type VerifyEmailRequest = z.infer<typeof VerifyEmailRequestSchema>;

export const ResendVerificationRequestSchema = z
  .object({
    email: EmailSchema,
  })
  .strict();
export type ResendVerificationRequest = z.infer<
  typeof ResendVerificationRequestSchema
>;

export const LoginRequestSchema = z
  .object({
    email: EmailSchema,
    password: z.string().min(1, "Kata sandi wajib diisi").max(128),
  })
  .strict();
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const ForgotPasswordRequestSchema = z
  .object({
    email: EmailSchema,
  })
  .strict();
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;

export const ResetPasswordRequestSchema = z
  .object({
    token: TokenSchema,
    newPassword: PasswordSchema,
  })
  .strict();
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

/**
 * Varian form P-07 dengan konfirmasi. `newPasswordConfirm` hanya divalidasi di
 * klien dan tidak dikirim ke A-09 (skema request `.strict()`).
 */
export const ResetPasswordFormSchema = ResetPasswordRequestSchema.extend({
  newPasswordConfirm: z.string().min(1, "Konfirmasi kata sandi wajib diisi"),
}).superRefine((value, ctx) => {
  if (value.newPassword !== value.newPasswordConfirm) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["newPasswordConfirm"],
      message: "Konfirmasi kata sandi tidak cocok",
      params: { errorCode: "PASSWORD_MISMATCH" },
    });
  }
});
export type ResetPasswordForm = z.infer<typeof ResetPasswordFormSchema>;

const changePasswordBaseSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Kata sandi saat ini wajib diisi")
      .max(128),
    newPassword: PasswordSchema,
  })
  .strict();

export const ChangePasswordRequestSchema = changePasswordBaseSchema.superRefine(
  (value, ctx) => {
    if (value.currentPassword === value.newPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newPassword"],
        message: "Kata sandi baru tidak boleh sama dengan kata sandi lama",
        params: { errorCode: "PASSWORD_POLICY" },
      });
    }
  },
);
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;

/**
 * Varian form ubah kata sandi dengan konfirmasi.
 */
export const ChangePasswordFormSchema = changePasswordBaseSchema
  .extend({
    newPasswordConfirm: z.string().min(1, "Konfirmasi kata sandi wajib diisi"),
  })
  .superRefine((value, ctx) => {
    if (value.currentPassword === value.newPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newPassword"],
        message: "Kata sandi baru tidak boleh sama dengan kata sandi lama",
        params: { errorCode: "PASSWORD_POLICY" },
      });
    }
    if (value.newPassword !== value.newPasswordConfirm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newPasswordConfirm"],
        message: "Konfirmasi kata sandi tidak cocok",
        params: { errorCode: "PASSWORD_MISMATCH" },
      });
    }
  });
export type ChangePasswordForm = z.infer<typeof ChangePasswordFormSchema>;
