import { Ban, CheckCircle2, Clock, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { QuotaMeter } from "@/components/shared/quota-meter";
import type {
  RegistrantCounts,
  RegistrantEventMeta,
} from "@/lib/types/contracts";

export interface RegistrantSummaryCardsProps {
  counts: RegistrantCounts;
  event: RegistrantEventMeta;
}

interface SummaryCardProps {
  label: string;
  tone: "success" | "warning" | "danger" | "neutral";
  value: string;
  hint: string;
  icon: typeof CheckCircle2;
  children?: ReactNode;
}

const TONE_CLASS = {
  success: "bg-success-bg text-success-ink",
  warning: "bg-warning-bg text-warning-ink",
  danger: "bg-danger-bg text-danger-ink",
  neutral: "bg-canvas text-text-muted",
} as const;

function SummaryCard({
  label,
  tone,
  value,
  hint,
  icon: Icon,
  children,
}: SummaryCardProps) {
  return (
    <section className="flex flex-col justify-between h-full min-h-[148px] sm:min-h-[160px] rounded-2xl border border-border bg-surface p-3.5 sm:p-5 shadow-xs transition-shadow hover:shadow-sm">
      <div className="flex items-center justify-between gap-1.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] sm:text-xs font-semibold shrink-0 ${TONE_CLASS[tone]}`}
        >
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-current"
          />
          {label}
        </span>
        <Icon
          aria-hidden="true"
          className="size-4 sm:size-5 shrink-0 text-text-subtle"
          strokeWidth={1.75}
        />
      </div>

      <div className="my-auto flex flex-col justify-center gap-1.5 py-1">
        <p className="text-xl sm:text-2xl lg:text-3xl font-extrabold tabular-nums tracking-tight text-text leading-tight">
          {value}
        </p>
        {children ? <div className="mt-1 w-full">{children}</div> : null}
      </div>

      <p className="text-[11px] sm:text-xs text-text-subtle leading-normal truncate pt-1.5 border-t border-border/40 mt-auto" title={hint}>
        {hint}
      </p>
    </section>
  );
}

/**
 * Empat kartu ringkasan P-14 (UIUX): diterima/kuota, menunggu, ditolak, dan
 * dibatalkan. Angka berasal dari `meta.counts` A-31; kuota dari `meta.event`.
 */
export function RegistrantSummaryCards({
  counts,
  event,
}: RegistrantSummaryCardsProps) {
  const acceptedLabel = event.requiresSelection ? "Diterima" : "Terdaftar";
  const maxQuota = event.maxQuota;
  const full = maxQuota !== null && counts.REGISTERED >= maxQuota;

  return (
    <div className="grid grid-cols-2 gap-[var(--space-3)] lg:grid-cols-4 lg:gap-[var(--space-4)]">
      <SummaryCard
        label={acceptedLabel}
        tone="success"
        icon={CheckCircle2}
        value={
          maxQuota === null
            ? String(counts.REGISTERED)
            : `${counts.REGISTERED} / ${maxQuota}`
        }
        hint={
          maxQuota === null
            ? "Kuota belum diatur"
            : full
              ? `${counts.REGISTERED} / ${maxQuota} terisi (Penuh)`
              : `${counts.REGISTERED} / ${maxQuota} terisi`
        }
      >
        {maxQuota !== null ? (
          <QuotaMeter current={counts.REGISTERED} max={maxQuota} />
        ) : null}
      </SummaryCard>

      <SummaryCard
        label="Menunggu"
        tone="warning"
        icon={Clock}
        value={String(counts.PENDING)}
        hint="Perlu ditinjau"
      />

      <SummaryCard
        label="Ditolak"
        tone="danger"
        icon={XCircle}
        value={String(counts.REJECTED)}
        hint="Kandidat tidak lolos"
      />

      <SummaryCard
        label="Dibatalkan"
        tone="neutral"
        icon={Ban}
        value={String(counts.CANCELLED)}
        hint="Oleh pendaftar"
      />
    </div>
  );
}
