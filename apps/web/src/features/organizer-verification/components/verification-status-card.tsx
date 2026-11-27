"use client";

import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { EmailVerificationBanner } from "@/features/auth/components/email-verification-banner";
import type {
  OrganizerVerification,
  VerificationSubmission,
} from "@/lib/types/contracts";
import { VerificationDocumentList } from "./verification-document-list";
import { VerificationUploadForm } from "./verification-upload-form";

export interface VerificationStatusCardProps {
  verification: OrganizerVerification;
  /** Email akun dari A-07 untuk tombol kirim ulang A-04. */
  email: string | null;
  onSubmitted?: (submission: VerificationSubmission) => void;
}

const CARD_CLASS =
  "rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm";

/**
 * P-11 (FRONTEND 5.4): satu kartu sesuai `verificationState` A-20. Form unggah
 * hanya muncul pada `NOT_SUBMITTED` dan `NEED_MORE_DOCS`, dan selalu ditahan
 * bila email belum terverifikasi.
 */
export function VerificationStatusCard({
  verification,
  email,
  onSubmitted,
}: VerificationStatusCardProps) {
  if (!verification.emailVerified) {
    return (
      <section aria-labelledby="verification-title" className={CARD_CLASS}>
        <h2
          id="verification-title"
          className="mb-[var(--space-4)] text-h3 font-semibold text-text"
        >
          Verifikasi email dulu
        </h2>

        {email ? (
          <EmailVerificationBanner email={email} />
        ) : (
          <Alert tone="warning" title="Email Anda belum terverifikasi">
            Buka tautan verifikasi yang dikirim ke email Anda sebelum mengunggah
            dokumen.
          </Alert>
        )}

        <p className="mt-[var(--space-4)] text-small text-text-muted">
          Form unggah dokumen aktif setelah email terverifikasi.
        </p>
      </section>
    );
  }

  const state = verification.verificationState;

  if (state === "APPROVED") {
    return (
      <section aria-labelledby="verification-title" className={CARD_CLASS}>
        <StatusBadge kind="verification" value="APPROVED" />
        <h2
          id="verification-title"
          className="mt-[var(--space-3)] text-h3 font-semibold text-text"
        >
          Organisasi Anda terverifikasi
        </h2>
        <p className="mt-[var(--space-1)] text-body text-text-muted">
          Anda dapat membuat dan menerbitkan acara untuk mahasiswa.
        </p>
        <Link
          href="/organizer/events/new"
          className={`${buttonVariants()} mt-[var(--space-4)]`}
        >
          <CalendarPlus aria-hidden="true" className="size-4" />
          Buat acara
        </Link>
      </section>
    );
  }

  if (state === "REJECTED") {
    return (
      <section aria-labelledby="verification-title" className={CARD_CLASS}>
        <StatusBadge kind="verification" value="REJECTED" />
        <h2
          id="verification-title"
          className="mt-[var(--space-3)] text-h3 font-semibold text-text"
        >
          Pengajuan ditolak
        </h2>
        <p className="mt-[var(--space-1)] text-body text-text-muted">
          Pengajuan verifikasi organisasi Anda ditolak. Hubungi admin bila
          memerlukan penjelasan lebih lanjut.
        </p>

        {verification.current?.notes ? (
          <Alert
            tone="danger"
            title="Alasan penolakan"
            className="mt-[var(--space-4)]"
          >
            {verification.current.notes}
          </Alert>
        ) : null}

        {verification.current ? (
          <div className="mt-[var(--space-4)]">
            <VerificationDocumentList
              documents={verification.current.documents}
              label="Berkas pengajuan yang ditolak"
            />
          </div>
        ) : null}
      </section>
    );
  }

  if (state === "PENDING") {
    return (
      <section aria-labelledby="verification-title" className={CARD_CLASS}>
        <StatusBadge kind="verification" value="PENDING" />
        <h2
          id="verification-title"
          className="mt-[var(--space-3)] text-h3 font-semibold text-text"
        >
          Dokumen sedang ditinjau
        </h2>
        <p className="mt-[var(--space-1)] text-body text-text-muted">
          Admin akan memeriksa dokumen organisasi Anda. Anda akan menerima email
          setelah keputusan dibuat.
        </p>

        <div className="mt-[var(--space-4)]">
          <h3 className="mb-[var(--space-2)] text-body font-semibold text-text">
            Berkas terkirim
          </h3>
          <VerificationDocumentList
            documents={verification.current?.documents ?? []}
          />
        </div>
      </section>
    );
  }

  const needMoreDocs = state === "NEED_MORE_DOCS";

  return (
    <section aria-labelledby="verification-title" className={CARD_CLASS}>
      <StatusBadge kind="verification" value={state} />
      <h2
        id="verification-title"
        className="mt-[var(--space-3)] text-h3 font-semibold text-text"
      >
        {needMoreDocs
          ? "Admin meminta dokumen tambahan"
          : "Belum mengunggah dokumen"}
      </h2>
      <p className="mt-[var(--space-1)] text-body text-text-muted">
        {needMoreDocs
          ? "Unggah dokumen tambahan yang diminta admin, lalu kirim ulang pengajuan."
          : "Unggah dokumen legalitas organisasi untuk diverifikasi admin. Berkas lama tetap tersimpan di riwayat."}
      </p>

      {needMoreDocs && verification.current?.notes ? (
        <Alert
          tone="info"
          title="Catatan admin"
          className="mt-[var(--space-4)]"
        >
          {verification.current.notes}
        </Alert>
      ) : null}

      {verification.canSubmit ? (
        <div className="mt-[var(--space-5)]">
          <VerificationUploadForm
            limits={verification.limits}
            submitLabel={needMoreDocs ? "Kirim ulang dokumen" : "Kirim dokumen"}
            onSubmitted={onSubmitted}
          />
        </div>
      ) : (
        <Alert
          tone="warning"
          title="Pengajuan belum dapat dikirim"
          className="mt-[var(--space-4)]"
        >
          Status verifikasi Anda belum memungkinkan pengajuan baru.
        </Alert>
      )}
    </section>
  );
}
