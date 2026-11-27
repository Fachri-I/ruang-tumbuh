/**
 * Pemeriksaan *magic bytes* 16 byte pertama (S-24, BACKEND 9.3). Klien tidak
 * dipercaya: `Content-Type` yang benar tetap harus disertai isi berkas yang
 * sesuai. SVG dan HTML tidak pernah lolos karena tidak ada di daftar putih.
 */
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46]; // RIFF
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50]; // WEBP pada offset 8

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) {
    return false;
  }

  return signature.every((value, index) => bytes[index] === value);
}

function hasWebpContainer(bytes: Uint8Array): boolean {
  return (
    startsWith(bytes, RIFF_SIGNATURE) &&
    bytes.length >= 12 &&
    WEBP_SIGNATURE.every((value, index) => bytes[8 + index] === value)
  );
}

export function matchesMagicBytes(
  mimeType: string,
  bytes: Uint8Array,
): boolean {
  switch (mimeType) {
    case "application/pdf":
      return startsWith(bytes, PDF_SIGNATURE);
    case "image/png":
      return startsWith(bytes, PNG_SIGNATURE);
    case "image/jpeg":
      return startsWith(bytes, JPEG_SIGNATURE);
    case "image/webp":
      return hasWebpContainer(bytes);
    default:
      return false;
  }
}
