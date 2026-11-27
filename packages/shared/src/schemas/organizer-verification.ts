import { z } from "zod";
import { UPLOAD_LIMITS } from "../constants/uploads.js";
import { UuidSchema } from "./common.js";

function mimeAllowed(allowed: readonly string[], mimeType: string): boolean {
  return allowed.includes(mimeType);
}

const VerificationDocumentRequestSchema = z
  .object({
    objectKey: z.string().trim().min(1).max(512),
    originalFilename: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().min(1),
    sizeBytes: z.number().int().min(0),
  })
  .strict()
  .superRefine((document, ctx) => {
    const limits = UPLOAD_LIMITS.VERIFICATION_DOCUMENT;

    if (!mimeAllowed(limits.ALLOWED_MIMES, document.mimeType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mimeType"],
        message: "Tipe berkas tidak diizinkan",
        params: { errorCode: "FILE_TYPE_NOT_ALLOWED" },
      });
    }

    if (document.sizeBytes <= 0 || document.sizeBytes > limits.MAX_SIZE_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sizeBytes"],
        message: "Ukuran berkas harus antara 1 byte dan 5 MB",
        params: { errorCode: "FILE_TOO_LARGE" },
      });
    }
  });

export const SubmitVerificationRequestSchema = z
  .object({
    documents: z
      .array(VerificationDocumentRequestSchema)
      .min(1, "Unggah minimal 1 berkas")
      .max(UPLOAD_LIMITS.VERIFICATION_DOCUMENT.MAX_FILES),
  })
  .strict();
export type SubmitVerificationRequest = z.infer<
  typeof SubmitVerificationRequestSchema
>;

export const UPLOAD_PURPOSES = ["POSTER", "VERIFICATION_DOCUMENT"] as const;
export const UploadPurposeSchema = z.enum(UPLOAD_PURPOSES);
export type UploadPurpose = z.infer<typeof UploadPurposeSchema>;

export const PresignUploadRequestSchema = z
  .object({
    purpose: UploadPurposeSchema,
    filename: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().min(1),
    sizeBytes: z.number().int().min(0),
  })
  .strict()
  .superRefine((value, ctx) => {
    const limits =
      value.purpose === "POSTER"
        ? UPLOAD_LIMITS.POSTER
        : UPLOAD_LIMITS.VERIFICATION_DOCUMENT;

    if (!mimeAllowed(limits.ALLOWED_MIMES, value.mimeType)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mimeType"],
        message: "Tipe berkas tidak diizinkan",
        params: { errorCode: "FILE_TYPE_NOT_ALLOWED" },
      });
    }

    if (value.sizeBytes <= 0 || value.sizeBytes > limits.MAX_SIZE_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["sizeBytes"],
        message:
          value.purpose === "POSTER"
            ? "Ukuran poster maksimal 2 MB"
            : "Ukuran berkas maksimal 5 MB",
        params: { errorCode: "FILE_TOO_LARGE" },
      });
    }
  });
export type PresignUploadRequest = z.infer<typeof PresignUploadRequestSchema>;

export const VerificationIdParamSchema = z
  .object({
    verificationId: UuidSchema,
  })
  .strict();
export type VerificationIdParam = z.infer<typeof VerificationIdParamSchema>;

export const VerificationDocumentParamSchema = z
  .object({
    verificationId: UuidSchema,
    documentId: UuidSchema,
  })
  .strict();
export type VerificationDocumentParam = z.infer<
  typeof VerificationDocumentParamSchema
>;
