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
    <section className="flex flex-col justify-between gap-[var(--space-3)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm">
      <div className="flex items-center justify-between gap-[var(--space-2)]">
        <span
          className={`inline-flex items-center gap-1.5 rounded-[var(--radius-full)] px-[var(--space-2)] py-0.5 text-label font-semibold ${TONE_CLASS[tone]}`}
        >
          <span
            aria-hidden="true"
            className="size-1.5 rounded-[var(--radius-full)] bg-current"
          />
          {label}
        </span>
        <Icon
          aria-hidden="true"
          className="size-5 shrink-0 text-text-subtle"
          strokeWidth={1.75}
        />
      </div>

      <div className="flex flex-col gap-[var(--space-2)]">
        <p className="text-h2 font-bold tabular-nums text-text">{value}</p>
        {children}
      </div>

      <p className="text-small text-text-subtle">{hint}</p>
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
