import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface OrganizerPageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  leading?: ReactNode;
  className?: string;
}

/**
 * Header seragam untuk seluruh menu Dashboard Penyelenggara.
 * - Mobile: sticky top-0, rounded-b-3xl, gradasi biru.
 * - Desktop: kartu banner biru melengkung (md:rounded-2xl), padding lega (md:px-8 md:py-6),
 *   judul putih tegas + subjudul biru muda, serta slot aksi sejajar di kanan.
 */
export function OrganizerPageHeader({
  title,
  subtitle,
  action,
  leading,
  className,
}: OrganizerPageHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 bg-gradient-to-r from-blue-600 via-primary to-blue-700 text-white",
        "pt-3.5 pb-4.5 -mx-[var(--gutter)] px-[var(--gutter)] rounded-b-3xl shadow-lg shadow-blue-900/15 border-b border-blue-500/20 mb-5",
        "md:static md:mx-0 md:px-8 md:py-6 md:rounded-2xl md:border md:border-blue-500/20 md:shadow-md md:shadow-blue-900/10 md:mb-6",
        "md:flex md:flex-row md:items-center md:justify-between md:gap-6",
        className,
      )}
    >
      <div className="flex items-center gap-4 min-w-0">
        {leading}
        <div className="flex flex-col gap-1.5 min-w-0">
          <h1 className="text-h2 md:text-[28px] md:leading-[36px] font-bold tracking-tight text-white">
            {title}
          </h1>
          {subtitle ? (
            <p className="max-w-2xl text-small md:text-body text-blue-100">
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
