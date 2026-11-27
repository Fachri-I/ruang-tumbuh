import type { ReactNode } from "react";
import {
  CircleCheck,
  CircleX,
  Info,
  TriangleExclamationPoint,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertTone = "info" | "success" | "warning" | "danger";

export interface AlertProps {
  tone: AlertTone;
  title?: string;
  /** Tombol aksi di sisi kanan (desktop) atau bawah (mobile). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

interface ToneConfig {
  icon: LucideIcon;
  role?: "alert" | "status";
  className: string;
}

const TONE_CONFIG: Record<AlertTone, ToneConfig> = {
  info: {
    icon: Info,
    className: "border-info-border bg-info-bg text-info-ink",
  },
  success: {
    icon: CircleCheck,
    role: "status",
    className: "border-success-border bg-success-bg text-success-ink",
  },
  warning: {
    icon: TriangleExclamationPoint,
    role: "alert",
    className: "border-warning-border bg-warning-bg text-warning-ink",
  },
  danger: {
    icon: CircleX,
    role: "alert",
    className: "border-danger-border bg-danger-bg text-danger-ink",
  },
};

/**
 * Alert UIUX 4. Peringatan dan bahaya memakai `role="alert"`, sukses memakai
 * `role="status"` agar pembaca layar mengumumkannya (UIUX 7).
 */
export function Alert({
  tone,
  title,
  action,
  children,
  className,
}: AlertProps) {
  const config = TONE_CONFIG[tone];
  const Icon = config.icon;

  return (
    <div
      role={config.role}
      className={cn(
        "flex flex-col gap-[var(--space-3)] rounded-[var(--radius-xl)] border p-[var(--space-4)] sm:flex-row sm:items-center sm:justify-between",
        config.className,
        className,
      )}
    >
      <div className="flex items-start gap-[var(--space-3)]">
        <Icon
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0"
          strokeWidth={1.75}
        />
        <div className="min-w-0">
          {title ? <p className="text-body font-semibold">{title}</p> : null}
          <div className={cn("text-small", title && "mt-0.5")}>{children}</div>
        </div>
      </div>
      {action ? (
        <div className="shrink-0 sm:pl-[var(--space-4)]">{action}</div>
      ) : null}
    </div>
  );
}
