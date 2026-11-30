import type { EventCategory } from "@ruang-tumbuh/shared";

/**
 * Label dan kelas token kategori acara (UIUX 3.1).
 */

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  SEMINAR: "Seminar",
  WORKSHOP: "Workshop",
  KEPANITIAAN: "Kepanitiaan",
  LAINNYA: "Lainnya",
};

export const CATEGORY_BADGE_CLASS: Record<EventCategory, string> = {
  SEMINAR: "bg-[#DBEAFE] text-[#1D4ED8]",
  WORKSHOP: "bg-[#F3E8FF] text-[#7E22CE]",
  KEPANITIAAN: "bg-[#FFEDD5] text-[#C2410C]",
  LAINNYA: "bg-[#E2E8F0] text-[#334155]",
};

/** Gradien poster pengganti saat `posterUrl` bernilai `null`. */
export const CATEGORY_GRADIENT_CLASS: Record<EventCategory, string> = {
  SEMINAR: "bg-gradient-to-br from-[#2563EB] to-[#1E40AF]",
  WORKSHOP: "bg-gradient-to-br from-[#9333EA] to-[#6B21A8]",
  KEPANITIAAN: "bg-gradient-to-br from-[#C2410C] to-[#9A3412]",
  LAINNYA: "bg-gradient-to-br from-[#475569] to-[#1E293B]",
};
