import type { EventCategory } from "@ruang-tumbuh/shared";

/**
 * Label dan kelas token kategori acara (UIUX 3.1). Kelas memakai token
 * `--color-cat-*` sehingga tidak ada nilai warna mentah di komponen.
 */

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  SEMINAR: "Seminar",
  WORKSHOP: "Workshop",
  KEPANITIAAN: "Kepanitiaan",
  LAINNYA: "Lainnya",
};

export const CATEGORY_BADGE_CLASS: Record<EventCategory, string> = {
  SEMINAR: "bg-cat-seminar-bg text-cat-seminar-ink",
  WORKSHOP: "bg-cat-workshop-bg text-cat-workshop-ink",
  KEPANITIAAN: "bg-cat-kepanitiaan-bg text-cat-kepanitiaan-ink",
  LAINNYA: "bg-cat-lainnya-bg text-cat-lainnya-ink",
};

/** Gradien poster pengganti saat `posterUrl` bernilai `null`. */
export const CATEGORY_GRADIENT_CLASS: Record<EventCategory, string> = {
  SEMINAR: "bg-linear-to-br from-cat-seminar-from to-cat-seminar-to",
  WORKSHOP: "bg-linear-to-br from-cat-workshop-from to-cat-workshop-to",
  KEPANITIAAN:
    "bg-linear-to-br from-cat-kepanitiaan-from to-cat-kepanitiaan-to",
  LAINNYA: "bg-linear-to-br from-cat-lainnya-from to-cat-lainnya-to",
};
