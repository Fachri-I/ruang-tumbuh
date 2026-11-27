import type { EventCategory } from "@ruang-tumbuh/shared";
import { cn } from "@/lib/utils";
import { CATEGORY_BADGE_CLASS, CATEGORY_LABELS } from "@/lib/format/category";

export interface CategoryBadgeProps {
  category: EventCategory;
  className?: string;
}

/** Badge kategori memakai pasangan token `--color-cat-*` (UIUX 3.1). */
export function CategoryBadge({ category, className }: CategoryBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-[var(--radius-full)] px-[var(--space-2)] py-0.5 text-label font-semibold",
        CATEGORY_BADGE_CLASS[category],
        className,
      )}
    >
      {CATEGORY_LABELS[category]}
    </span>
  );
}
