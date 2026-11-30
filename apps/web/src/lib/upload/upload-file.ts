import type { PresignUploadRequest, UploadPurpose } from "@ruang-tumbuh/shared";
import { apiFetch } from "@/lib/api/client";
import type { PresignedUpload } from "@/lib/types/contracts";

/**
 * A-22: presigned `PUT` untuk satu berkas. `Content-Type` (dan `Content-Length`
 * menurut kontrak) ditandatangani server; klien hanya memakai `headers` yang
 * dikembalikan.
 */
export async function presignUpload(
  input: PresignUploadRequest,
  options?: { headers?: Record<string, string> },
): Promise<PresignedUpload> {
  const { data } = await apiFetch<PresignedUpload>(
    "/organizer/uploads/presign",
    { method: "POST", body: input, headers: options?.headers },
  );

  return data;
}

/**
 * Unggah objek ke storage. XHR dipakai karena `fetch` belum melaporkan
 * progres unggahan (FRONTEND 7.4); cookie tidak ikut karena URL sudah
 * ditandatangani.
 */
export function putFile(
  presigned: PresignedUpload,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ objectKey: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(presigned.method, presigned.uploadUrl);

    for (const [name, value] of Object.entries(presigned.headers)) {
      xhr.setRequestHeader(name, value);
    }

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return;

      onProgress?.(Math.round((event.loaded / event.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ objectKey: presigned.objectKey });
        return;
      }

      reject(new Error("UPLOAD_FAILED"));
    };

    xhr.onerror = () => reject(new Error("UPLOAD_FAILED"));
    xhr.send(file);
  });
}

/**
 * FRONTEND 7.4: presign A-22 lalu `PUT` berkas ke storage. Satu panggilan
 * untuk satu berkas; pemanggil dapat menjalankannya paralel.
 */
export async function uploadFile(
  purpose: UploadPurpose,
  file: File,
  onProgress?: (percent: number) => void,
  options?: { headers?: Record<string, string> },
): Promise<{ objectKey: string }> {
  const presigned = await presignUpload(
    {
      purpose,
      filename: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    },
    { headers: options?.headers },
  );

  return putFile(presigned, file, onProgress);
}
