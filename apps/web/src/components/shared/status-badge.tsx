import type {
  DisplayEventStatus,
  DisplayVerificationState,
  RegistrationStatus,
} from "@ruang-tumbuh/shared";
import { cn } from "@/lib/utils";
import {
  STATUS_LABELS,
  STATUS_TONE,
  registrationLabel,
  type StatusTone,
} from "@/lib/format/status-labels";

export type StatusBadgeProps =
  | { kind: "event"; value: DisplayEventStatus; className?: string }
  | {
      kind: "registration";
      value: RegistrationStatus;
      requiresSelection?: boolean;
      className?: string;
    }
  | {
      kind: "verification";
      value: DisplayVerificationState;
      className?: string;
    };

const TONE_CLASS: Record<StatusTone, string> = {
  success: "border-success-border bg-success-bg text-success-ink",
  warning: "border-warning-border bg-warning-bg text-warning-ink",
  danger: "border-danger-border bg-danger-bg text-danger-ink",
  info: "border-info-border bg-info-bg text-info-ink",
  neutral: "border-border bg-canvas text-text-muted",
};

function resolveLabel(props: StatusBadgeProps): string {
  switch (props.kind) {
    case "event":
      return STATUS_LABELS.event[props.value];
    case "registration":
      return props.value === "REGISTERED"
        ? registrationLabel(props.requiresSelection ?? false)
        : STATUS_LABELS.registration[props.value];
    case "verification":
      return STATUS_LABELS.verification[props.value];
  }
}

function resolveTone(props: StatusBadgeProps): StatusTone {
  switch (props.kind) {
    case "event":
      return STATUS_TONE.event[props.value];
    case "registration":
      return STATUS_TONE.registration[props.value];
    case "verification":
      return STATUS_TONE.verification[props.value];
  }
}

/**
 * Badge status FRONTEND 5.2. Selalu berisi teks; titik warna hanya hiasan
 * sehingga status tetap terbaca tanpa warna (UIUX 7).
 */
export function StatusBadge(props: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-[var(--space-1)] rounded-[var(--radius-full)] border px-[var(--space-2)] py-0.5 text-label font-semibold",
        TONE_CLASS[resolveTone(props)],
        props.className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {resolveLabel(props)}
    </span>
  );
}
