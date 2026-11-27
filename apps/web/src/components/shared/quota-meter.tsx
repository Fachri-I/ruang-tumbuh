import { cn } from "@/lib/utils";

export interface QuotaMeterProps {
  current: number;
  max: number;
  className?: string;
}

/**
 * Meter kuota UIUX 4: `role="progressbar"` dengan `aria-valuenow`/`max`.
 * Saat penuh warna berubah ke token peringatan dan teks tetap menjelaskan
 * angka sebenarnya (bukan hanya warna).
 */
export function QuotaMeter({ current, max, className }: QuotaMeterProps) {
  const safeMax = Math.max(0, max);
  const safeCurrent = Math.max(0, current);
  const percent =
    safeMax > 0 ? Math.round(Math.min(1, safeCurrent / safeMax) * 100) : 0;
  const full = safeMax > 0 && safeCurrent >= safeMax;

  return (
    <div className={cn("w-full", className)}>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.min(safeCurrent, safeMax)}
        aria-valuetext={`${safeCurrent} dari ${safeMax} terisi`}
        aria-label="Kuota terisi"
        className="h-1.5 w-full overflow-hidden rounded-[var(--radius-full)] bg-border"
      >
        <div
          className={cn(
            "h-full rounded-[var(--radius-full)] transition-[width] duration-300",
            full ? "bg-warning-ink" : "bg-primary",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-[var(--space-2)] flex items-center justify-between gap-[var(--space-2)]">
        <span
          className={cn(
            "text-small font-medium",
            full ? "text-warning-ink" : "text-text-muted",
          )}
        >
          {safeCurrent} / {safeMax} terisi
        </span>
        <span
          className={cn(
            "text-small font-semibold",
            full ? "text-warning-ink" : "text-text-subtle",
          )}
        >
          {percent}%
        </span>
      </div>
    </div>
  );
}
