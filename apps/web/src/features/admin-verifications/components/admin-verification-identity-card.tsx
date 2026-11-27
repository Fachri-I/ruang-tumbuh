import { MailCheck, ShieldCheck } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import { StatusBadge } from "@/components/shared/status-badge";
import type { AdminVerificationDetail } from "@/lib/types/contracts";

export interface AdminVerificationIdentityCardProps {
  detail: AdminVerificationDetail;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Identitas organisasi P-16 (A-39). `domainAutoValidated` berasal dari
 * domain `ac.id` (PRD 5.5); `emailVerifiedAt` membuktikan kepemilikan email
 * institusi.
 */
export function AdminVerificationIdentityCard({
  detail,
}: AdminVerificationIdentityCardProps) {
  const { organization } = detail;

  return (
    <section
      aria-labelledby="admin-organization-heading"
      className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] border-b border-border pb-[var(--space-4)]">
        <h2
          id="admin-organization-heading"
          className="text-h3 font-semibold text-text"
        >
          Identitas organisasi
        </h2>
        <StatusBadge kind="verification" value={detail.status} />
      </div>

      <div className="mt-[var(--space-5)] grid grid-cols-1 gap-[var(--space-5)] md:grid-cols-2">
        <div className="flex items-center gap-[var(--space-3)]">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-primary-soft text-h4 font-bold tracking-wide text-primary-ink"
          >
            {initials(organization.name)}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="text-label font-semibold uppercase tracking-wider text-text-subtle">
              Nama organisasi
            </span>
            <span className="truncate text-body font-semibold text-text">
              {organization.name}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-center">
          <span className="text-label font-semibold uppercase tracking-wider text-text-subtle">
            Email resmi
          </span>
          <span className="break-words text-body text-text">
            {organization.email}
          </span>
        </div>

        <div className="flex flex-col justify-center">
          <span className="text-label font-semibold uppercase tracking-wider text-text-subtle">
            Domain email
          </span>
          <span className="mt-[var(--space-1)] inline-flex items-center gap-[var(--space-2)] text-body text-text">
            <ShieldCheck
              aria-hidden="true"
              className="size-4 text-text-subtle"
            />
            {organization.emailDomain}
            <span className="text-small text-text-muted">
              {organization.domainAutoValidated
                ? "· Tervalidasi otomatis"
                : "· Perlu tinjauan manual"}
            </span>
          </span>
        </div>

        <div className="flex flex-col justify-center">
          <span className="text-label font-semibold uppercase tracking-wider text-text-subtle">
            Email terverifikasi
          </span>
          <span className="mt-[var(--space-1)] inline-flex items-center gap-[var(--space-2)] text-body text-text">
            <MailCheck aria-hidden="true" className="size-4 text-text-subtle" />
            {organization.emailVerifiedAt ? (
              <DateTime value={organization.emailVerifiedAt} mode="full" />
            ) : (
              "Belum diverifikasi"
            )}
          </span>
        </div>

        <div className="flex flex-col justify-center border-t border-border pt-[var(--space-4)] md:col-span-2">
          <span className="text-label font-semibold uppercase tracking-wider text-text-subtle">
            Tanggal bergabung
          </span>
          <span className="text-body text-text">
            <DateTime value={organization.createdAt} mode="full" />
          </span>
        </div>
      </div>
    </section>
  );
}
