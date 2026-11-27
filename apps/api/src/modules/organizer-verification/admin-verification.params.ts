import {
  VerificationDocumentParamSchema,
  VerificationIdParamSchema,
} from "@ruang-tumbuh/shared";
import { notFound } from "../../common/guards/guard.utils.js";

/**
 * Parameter jalur bukan UUID dijawab `404` (bukan `422`) agar pola ID tidak
 * bocor (BACKEND 7.1).
 */
export function parseVerificationId(params: unknown): string {
  const result = VerificationIdParamSchema.safeParse(params);
  if (!result.success) {
    throw notFound();
  }

  return result.data.verificationId;
}

/** A-40: kedua ID wajib UUID; selain itu `404`. */
export function parseVerificationDocumentParams(params: unknown): {
  verificationId: string;
  documentId: string;
} {
  const result = VerificationDocumentParamSchema.safeParse(params);
  if (!result.success) {
    throw notFound();
  }

  return result.data;
}
