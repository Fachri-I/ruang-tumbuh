import type {
  PresignUploadRequest,
  SubmitVerificationRequest,
  UploadPurpose,
} from "@ruang-tumbuh/shared";
import { apiFetch } from "@/lib/api/client";
import {
  presignUpload as presign,
  uploadFile as uploadToStorage,
} from "@/lib/upload/upload-file";
import type {
  OrganizerVerification,
  PresignedUpload,
  VerificationSubmission,
} from "@/lib/types/contracts";

/**
 * A-20: ringkasan verifikasi organisasi pemanggil. `current` adalah pengajuan
 * terbaru dan `history` seluruh pengajuan sebelumnya (terbaru dulu).
 */
export async function getVerification(): Promise<OrganizerVerification> {
  const { data } = await apiFetch<OrganizerVerification>(
    "/organizer/verification",
  );

  return data;
}

/**
 * A-21: mengirim pengajuan `PENDING` baru dari `objectKey` hasil A-22. Server
 * memeriksa ulang objek di storage sebelum transaksi.
 */
export async function submitVerification(
  input: SubmitVerificationRequest,
): Promise<VerificationSubmission> {
  const { data } = await apiFetch<VerificationSubmission>(
    "/organizer/verification",
    { method: "POST", body: input },
  );

  return data;
}

/** A-22: presigned `PUT` untuk satu berkas (bukan unggahan multipart). */
export async function presignUpload(
  input: PresignUploadRequest,
): Promise<PresignedUpload> {
  return presign(input);
}

/**
 * FRONTEND 7.4: presign A-22 lalu `PUT` berkas ke storage. Urutan argumen
 * mengikuti pemakaian P-11 (`file` lebih dulu); helper bersama menerima
 * `purpose` lebih dulu.
 */
export async function uploadFile(
  file: File,
  purpose: UploadPurpose,
  onProgress?: (percent: number) => void,
  options?: { headers?: Record<string, string> },
): Promise<{ objectKey: string }> {
  return uploadToStorage(purpose, file, onProgress, options);
}
