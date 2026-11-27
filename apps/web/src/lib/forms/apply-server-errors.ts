import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "@/lib/api/errors";

/**
 * Pesan UIUX 8.3 untuk kode detail tertentu. Kode lain memakai `message` dari
 * server karena pesannya sudah aman ditampilkan (DESIGN_PLAN 3.8.1).
 */
const CODE_MESSAGES: Record<string, string> = {
  EMAIL_TAKEN: "Email sudah terdaftar",
  EMAIL_DOMAIN_NOT_ALLOWED:
    "Domain email tidak valid untuk penyelenggara. Gunakan email institusi.",
  CURRENT_PASSWORD_INCORRECT: "Kata sandi lama salah",
  NOTES_REQUIRED:
    "Catatan wajib diisi untuk meminta dokumen tambahan atau menolak.",
};

/**
 * FRONTEND 8.3: memetakan amplop galat API ke field React Hook Form.
 * `details[].field` memakai notasi titik yang sama dengan nama field RHF.
 * Galat tanpa field (mis. `RATE_LIMITED`) diteruskan ke `fallback`.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fallback: (message: string) => void,
): void {
  if (!(error instanceof ApiError)) {
    fallback("Terjadi kesalahan. Coba lagi.");
    return;
  }

  const details = error.details ?? [];
  const fieldDetails = details.filter((detail) => Boolean(detail.field));

  if (fieldDetails.length > 0) {
    for (const detail of fieldDetails) {
      const code = detail.code ?? error.code;
      const message = CODE_MESSAGES[code] ?? detail.message ?? error.message;

      setError(detail.field as Path<T>, { type: code, message });
    }

    return;
  }

  fallback(CODE_MESSAGES[error.code] ?? error.message);
}
