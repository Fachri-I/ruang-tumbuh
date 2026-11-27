import type { ZodIssue } from "zod";
import type { ErrorDetail } from "../errors/domain-error.js";

/**
 * Kode detail standar pada `details[]` (DESIGN_PLAN 3.8.1 dan 3.8.2).
 * Skema Zod dapat menambahkan `params.errorCode` untuk kode domain yang
 * lebih spesifik, misalnya `EMAIL_DOMAIN_NOT_ALLOWED`.
 */
const ZOD_ISSUE_CODES: Partial<Record<ZodIssue["code"], string>> = {
  invalid_type: "invalid_format",
  invalid_string: "invalid_format",
  invalid_enum_value: "invalid_enum",
  too_small: "too_small",
  too_big: "too_big",
  unrecognized_keys: "unrecognized_key",
};

function customErrorCode(issue: ZodIssue): string | undefined {
  if (!("params" in issue) || !issue.params) {
    return undefined;
  }

  const value = (issue.params as Record<string, unknown>).errorCode;
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * Mengubah isu Zod menjadi detail galat kontrak. Isu `invalid_type` dengan
 * nilai `undefined` dianggap field wajib yang belum diisi (`required`).
 */
export function mapZodIssue(issue: ZodIssue): ErrorDetail {
  const code =
    customErrorCode(issue) ??
    (issue.code === "invalid_type" && issue.received === "undefined"
      ? "required"
      : (ZOD_ISSUE_CODES[issue.code] ?? "invalid_format"));

  const field =
    issue.code === "unrecognized_keys"
      ? issue.keys.join(",")
      : issue.path.join(".");

  return {
    ...(field ? { field } : {}),
    code,
    message: issue.message,
  };
}
