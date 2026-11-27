import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Penggabung kelas standar shadcn/ui: `clsx` untuk kondisi, `tailwind-merge`
 * untuk memenangkan kelas terakhir saat ada konflik utilitas.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
