"use client";

import { Lock, Building2, Mail, Calendar, CheckCircle2, AlertCircle, FileQuestion } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import type { OrganizerProfile } from "@/lib/types/contracts";

export interface OrganizerIdentityCardProps {
  profile: OrganizerProfile;
}

/**
 * Kartu identitas organisasi P-20 (F-22, A-19). Seluruh field hanya baca:
 * nama dan email diubah admin, sehingga catatan di bawah daftar menjelaskan
 * jalur perubahan tersebut (UIUX P-20).
 *
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-20_profil-penyelenggara/desktop/index.html
 */
export function OrganizerIdentityCard({ profile }: OrganizerIdentityCardProps) {
  const { verificationState, approvedAt, createdAt } = profile;

  // Determine verification display based on state
  const getVerificationDisplay = () => {
    switch (verificationState) {
      case "APPROVED":
        return {
          label: "Terverifikasi",
          icon: (
            <svg aria-hidden="true" className="w-4 h-4 text-success-ink" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points="22 4 12 14.01 9 11.01" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ),
          className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-bg border border-success-border text-success-ink font-label text-label font-semibold shadow-xs",
        };
      case "PENDING":
        return {
          label: "Menunggu verifikasi",
          icon: (
            <svg aria-hidden="true" className="w-4 h-4 text-warning-ink" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ),
          className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning-bg border border-warning-border text-warning-ink font-label text-label font-semibold shadow-xs",
        };
      case "NEED_MORE_DOCS":
        return {
          label: "Perlu dokumen tambahan",
          icon: (
            <FileQuestion aria-hidden="true" className="w-4 h-4 text-warning-ink" />
          ),
          className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning-bg border border-warning-border text-warning-ink font-label text-label font-semibold shadow-xs",
        };
      case "REJECTED":
        return {
          label: "Ditolak",
          icon: (
            <AlertCircle aria-hidden="true" className="w-4 h-4 text-danger-ink" />
          ),
          className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-danger-bg border border-danger-border text-danger-ink font-label text-label font-semibold shadow-xs",
        };
      case "NOT_SUBMITTED":
      default:
        return {
          label: "Belum diverifikasi",
          icon: (
            <svg aria-hidden="true" className="w-4 h-4 text-text-subtle" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ),
          className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-canvas border border-border text-text-subtle font-label text-label font-semibold shadow-xs",
        };
    }
  };

  const verificationDisplay = getVerificationDisplay();

  return (
    <section
      aria-labelledby="organizer-identity-heading"
      className="bg-surface rounded-[var(--radius-xl)] p-[var(--space-6)] shadow-sm border border-border flex flex-col gap-[var(--space-6)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/60">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary-soft border border-blue-100 flex items-center justify-center text-primary-ink shadow-sm">
            <Building2 aria-hidden="true" className="w-7 h-7 text-primary" />
          </div>
          <div className="flex flex-col">
            <h2
              id="organizer-identity-heading"
              className="font-h3 text-h3 text-[#0F172A]"
            >
              Identitas organisasi
            </h2>
          </div>
        </div>
        <div className="self-start sm:self-auto">
          <span className={verificationDisplay.className}>
            {verificationDisplay.icon}
            {verificationDisplay.label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-canvas border border-border flex items-start gap-3.5 transition-colors hover:border-border-strong">
          <div className="w-9 h-9 rounded-lg bg-surface border border-border flex items-center justify-center text-text-subtle mt-0.5 shrink-0">
            <Building2 aria-hidden="true" className="w-4 h-4 text-primary" />
          </div>
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <span className="font-label text-label text-text-subtle uppercase tracking-wider">
              Nama Organisasi
            </span>
            <span className="font-body text-body font-semibold text-[#0F172A] truncate">
              {profile.name}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-canvas border border-border flex items-start gap-3.5 transition-colors hover:border-border-strong">
          <div className="w-9 h-9 rounded-lg bg-surface border border-border flex items-center justify-center text-text-subtle mt-0.5 shrink-0">
            <Mail aria-hidden="true" className="w-4 h-4 text-primary" />
          </div>
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <span className="font-label text-label text-text-subtle uppercase tracking-wider">
              Email
            </span>
            <span className="font-body text-body font-medium text-[#0F172A] truncate">
              {profile.email}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-canvas border border-border flex items-start gap-3.5 md:col-span-2 transition-colors hover:border-border-strong">
          <div className="w-9 h-9 rounded-lg bg-surface border border-border flex items-center justify-center text-text-subtle mt-0.5 shrink-0">
            <Calendar aria-hidden="true" className="w-4 h-4 text-primary" />
          </div>
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <span className="font-label text-label text-text-subtle uppercase tracking-wider">
              Tanggal Bergabung
            </span>
            <span className="font-body text-body text-on-surface">
              <DateTime value={createdAt} mode="full" />
            </span>
          </div>
        </div>

        {/* Tanggal Disetujui - only show for APPROVED state */}
        {verificationState === "APPROVED" && approvedAt && (
          <div className="p-4 rounded-xl bg-canvas border border-border flex items-start gap-3.5 md:col-span-2 transition-colors hover:border-border-strong">
            <div className="w-9 h-9 rounded-lg bg-surface border border-border flex items-center justify-center text-text-subtle mt-0.5 shrink-0">
              <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-success" />
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="font-label text-label text-text-subtle uppercase tracking-wider">
                Tanggal Disetujui
              </span>
              <span className="font-body text-body text-on-surface">
                <DateTime value={approvedAt} mode="full" />
              </span>
            </div>
          </div>
        )}

        {/* Status info for NOT_SUBMITTED */}
        {verificationState === "NOT_SUBMITTED" && (
          <div className="p-4 rounded-xl bg-canvas border border-border flex items-start gap-3.5 md:col-span-2 transition-colors hover:border-border-strong">
            <div className="w-9 h-9 rounded-lg bg-surface border border-border flex items-center justify-center text-text-subtle mt-0.5 shrink-0">
              <FileQuestion aria-hidden="true" className="w-4 h-4 text-warning" />
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="font-label text-label text-text-subtle uppercase tracking-wider">
                Status Verifikasi
              </span>
              <span className="font-body text-body text-text-muted">
                Belum mengunggah dokumen
              </span>
            </div>
          </div>
        )}

        {/* Status info for PENDING */}
        {verificationState === "PENDING" && (
          <div className="p-4 rounded-xl bg-canvas border border-border flex items-start gap-3.5 md:col-span-2 transition-colors hover:border-border-strong">
            <div className="w-9 h-9 rounded-lg bg-surface border border-border flex items-center justify-center text-text-subtle mt-0.5 shrink-0">
              <svg aria-hidden="true" className="w-4 h-4 text-warning" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="font-label text-label text-text-subtle uppercase tracking-wider">
                Status Verifikasi
              </span>
              <span className="font-body text-body text-text-muted">
                Dokumen dalam peninjauan admin
              </span>
            </div>
          </div>
        )}

        {/* Status info for NEED_MORE_DOCS */}
        {verificationState === "NEED_MORE_DOCS" && (
          <div className="p-4 rounded-xl bg-canvas border border-border flex items-start gap-3.5 md:col-span-2 transition-colors hover:border-border-strong">
            <div className="w-9 h-9 rounded-lg bg-surface border border-border flex items-center justify-center text-text-subtle mt-0.5 shrink-0">
              <FileQuestion aria-hidden="true" className="w-4 h-4 text-warning" />
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="font-label text-label text-text-subtle uppercase tracking-wider">
                Status Verifikasi
              </span>
              <span className="font-body text-body text-text-muted">
                Perlu dokumen tambahan
              </span>
            </div>
          </div>
        )}

        {/* Status info for REJECTED */}
        {verificationState === "REJECTED" && (
          <div className="p-4 rounded-xl bg-canvas border border-border flex items-start gap-3.5 md:col-span-2 transition-colors hover:border-border-strong">
            <div className="w-9 h-9 rounded-lg bg-surface border border-border flex items-center justify-center text-text-subtle mt-0.5 shrink-0">
              <AlertCircle aria-hidden="true" className="w-4 h-4 text-danger" />
            </div>
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="font-label text-label text-text-subtle uppercase tracking-wider">
                Status Verifikasi
              </span>
              <span className="font-body text-body text-text-muted">
                Dokumen ditolak, silakan unggah ulang
              </span>
            </div>
          </div>
        )}
      </div>

      <p className="flex items-center gap-2 p-3.5 rounded-xl bg-canvas border border-border text-small font-small text-text-subtle">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-text-subtle" />
        <span>Perubahan nama atau email lewat admin.</span>
      </p>
    </section>
  );
}