import { Lock } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import { StatusBadge } from "@/components/shared/status-badge";
import type { OrganizerProfile } from "@/lib/types/contracts";

export interface OrganizerIdentityCardProps {
  profile: OrganizerProfile;
}

/**
 * Kartu identitas organisasi P-20 (F-22, A-19). Seluruh field hanya baca:
 * nama dan email diubah admin, sehingga catatan di bawah daftar menjelaskan
 * jalur perubahan tersebut (UIUX P-20).
 */
export function OrganizerIdentityCard({ profile }: OrganizerIdentityCardProps) {
  return (
    <section
      aria-labelledby="organizer-identity-heading"
      className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
        <h2
          id="organizer-identity-heading"
          className="text-h3 font-bold tracking-tight text-text"
        >
          Identitas organisasi
        </h2>
        <StatusBadge kind="verification" value={profile.verificationState} />
      </div>

      <dl className="mt-[var(--space-5)] grid grid-cols-1 gap-[var(--space-5)] md:grid-cols-2">
        <div className="flex flex-col gap-[var(--space-1)]">
          <dt className="text-label font-semibold tracking-wide text-text-subtle uppercase">
            Nama organisasi
          </dt>
          <dd className="text-body font-semibold text-text">{profile.name}</dd>
        </div>

        <div className="flex flex-col gap-[var(--space-1)]">
          <dt className="text-label font-semibold tracking-wide text-text-subtle uppercase">
            Email
          </dt>
          <dd className="text-body font-medium break-words text-text">
            {profile.email}
          </dd>
        </div>

        <div className="flex flex-col gap-[var(--space-1)]">
          <dt className="text-label font-semibold tracking-wide text-text-subtle uppercase">
            Tanggal bergabung
          </dt>
          <dd className="text-body text-text">
            <DateTime value={profile.createdAt} mode="full" />
          </dd>
        </div>

        <div className="flex flex-col gap-[var(--space-1)]">
          <dt className="text-label font-semibold tracking-wide text-text-subtle uppercase">
            Tanggal verifikasi
          </dt>
          <dd className="text-body text-text">
            {profile.approvedAt ? (
              <DateTime value={profile.approvedAt} mode="full" />
            ) : (
              <span className="text-text-muted">Belum diverifikasi</span>
            )}
          </dd>
        </div>
      </dl>

      <p className="mt-[var(--space-5)] flex items-start gap-[var(--space-2)] border-t border-border pt-[var(--space-4)] text-small text-text-subtle">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Perubahan nama atau email lewat admin.
      </p>
    </section>
  );
}
