import type { EventCategory } from "@ruang-tumbuh/shared";

/**
 * Gambar poster resmi per kategori acara di `apps/web/public/images/posters/`.
 * Selalu digunakan sebagai poster bawaan maupun fallback gambar asli (tanpa kotak warna polos).
 */
export const DEFAULT_POSTER_BY_CATEGORY: Record<EventCategory, string> = {
  SEMINAR: "/images/posters/seminar.jpg",
  WORKSHOP: "/images/posters/workshop.jpg",
  KEPANITIAAN: "/images/posters/kepanitiaan.jpg",
  LAINNYA: "/images/posters/lainnya.jpg",
};

/**
 * Mengembalikan URL poster acara yang valid (mengutamakan `posterUrl` dari API/upload;
 * bila kosong/null, mengembalikan poster gambar asli kategori terkait).
 */
export function resolveEventPosterUrl(
  posterUrl: string | null | undefined,
  category?: EventCategory | null,
): string {
  const trimmed = posterUrl?.trim();
  if (trimmed && trimmed.length > 0) {
    return trimmed;
  }

  return (
    DEFAULT_POSTER_BY_CATEGORY[category ?? "LAINNYA"] ??
    DEFAULT_POSTER_BY_CATEGORY.LAINNYA
  );
}
