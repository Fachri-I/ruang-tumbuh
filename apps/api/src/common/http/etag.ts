import { createHash } from "node:crypto";

/**
 * ETag kuat dari isi respons (BACKEND 4 dan 6.7). Hash dihitung dari JSON yang
 * sama dengan yang dikirim, sehingga `If-None-Match` dapat divalidasi tanpa
 * menyimpan salinan tambahan.
 */
export function computeEtag(payload: unknown): string {
  return etagFromJson(JSON.stringify(payload));
}

export function etagFromJson(json: string): string {
  const digest = createHash("sha256").update(json).digest("base64url");
  return `"${digest}"`;
}

/**
 * Perbandingan lemah untuk `If-None-Match`: `W/"..."` dan `"..."` dianggap
 * sama, daftar dipisah koma, dan `*` cocok dengan representasi apa pun.
 */
export function matchesIfNoneMatch(
  header: string | string[] | undefined,
  etag: string,
): boolean {
  if (!header) {
    return false;
  }

  const value = Array.isArray(header) ? header.join(",") : header;

  return value.split(",").some((part) => {
    const candidate = part.trim();
    return candidate === "*" || candidate === etag || candidate === `W/${etag}`;
  });
}
