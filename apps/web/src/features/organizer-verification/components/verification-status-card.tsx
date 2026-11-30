"use client";

import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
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

const CARD_CLASS = "bg-surface rounded-xl p-6 shadow-sm border border-border flex flex-col";

/**
 * P-11: satu kartu sesuai `verificationState` A-20. Form unggah
 * hanya muncul pada `NOT_SUBMITTED` dan `NEED_MORE_DOCS`, dan selalu ditahan
 * bila email belum terverifikasi.
 * Design-stitch exact match.
 */
export function VerificationStatusCard({
  verification,
  email,
  onSubmitted,
}: VerificationStatusCardProps) {
  // Email belum terverifikasi - show banner
  if (!verification.emailVerified) {
    return (
      <section aria-labelledby="verification-title" className={CARD_CLASS}>
        <h2 id="verification-title" className="sr-only">Verifikasi email</h2>
        {email ? (
          <EmailVerificationBanner email={email} />
        ) : (
          <Alert tone="warning" title="Email Anda belum terverifikasi">
            Buka tautan verifikasi yang dikirim ke email Anda sebelum mengunggah
            dokumen.
          </Alert>
        )}
        <p className="mt-4 font-body text-body text-text-muted">
          Form unggah dokumen aktif setelah email terverifikasi.
        </p>
      </section>
    );
  }

  const state = verification.verificationState;

  // PENDING - Dokumen sedang ditinjau
  if (state === "PENDING") {
    return (
      <section aria-labelledby="verification-title" className={CARD_CLASS}>
        <div className="flex items-center">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label font-semibold bg-warning-bg text-warning-ink border border-warning-border">
            Menunggu tinjauan
          </span>
        </div>
        <h3 id="verification-title" className="font-h3 text-h3 text-[#0F172A] mt-3">
          Dokumen sedang ditinjau
        </h3>
        <p className="font-body text-body text-text-muted mt-1">
          Tim admin sedang meninjau dokumen legalitas organisasi Anda. Proses ini memerlukan waktu 1-3 hari kerja.
        </p>
        {verification.current?.documents.length ? (
          <div className="mt-6">
            <h4 className="font-h4 text-h4 text-[#0F172A] mb-4">Berkas terkirim</h4>
            <VerificationDocumentList documents={verification.current.documents} />
          </div>
        ) : null}
      </section>
    );
  }

  // APPROVED - Organisasi terverifikasi
  if (state === "APPROVED") {
    return (
      <section aria-labelledby="verification-title" className={CARD_CLASS}>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label font-semibold bg-success-bg text-success-ink border border-success-border">
            Terverifikasi
          </span>
        </div>
        <h3 id="verification-title" className="font-h3 text-h3 text-[#0F172A] mt-3">
          Organisasi Anda terverifikasi
        </h3>
        <p className="font-body text-body text-text-muted mt-1">
          Dokumen legalitas organisasi Anda telah diverifikasi. Anda dapat membuat
          dan menerbitkan acara untuk mahasiswa.
        </p>

        {verification.current?.documents.length ? (
          <div className="mt-6">
            <h4 className="font-h4 text-h4 text-[#0F172A] mb-4">Berkas yang diverifikasi</h4>
            <VerificationDocumentList documents={verification.current.documents} />
          </div>
        ) : null}

        <Link
          href="/organizer/events/new"
          className={`${Button({ variant: "primary", className: "mt-4" })} w-full`}
        >
          <CalendarPlus aria-hidden="true" className="size-4" />
          Buat acara
        </Link>
      </section>
    );
  }

  // REJECTED - Pengajuan ditolak
  if (state === "REJECTED") {
    return (
      <section aria-labelledby="verification-title" className={CARD_CLASS}>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label font-semibold bg-danger-bg text-danger-ink border border-danger-border">
            Ditolak
          </span>
        </div>
        <h3 id="verification-title" className="font-h3 text-h3 text-[#0F172A] mt-3">
          Pengajuan ditolak
        </h3>
        <p className="font-body text-body text-text-muted mt-1">
          Pengajuan verifikasi organisasi Anda ditolak. Hubungi admin bila
          memerlukan penjelasan lebih lanjut.
        </p>

        {verification.current?.notes ? (
          <Alert tone="danger" title="Alasan penolakan" className="mt-4">
            {verification.current.notes}
          </Alert>
        ) : null}

        {verification.current ? (
          <div className="mt-4">
            <VerificationDocumentList
              documents={verification.current.documents}
              label="Berkas pengajuan yang ditolak"
            />
          </div>
        ) : null}
      </section>
    );
  }

  // NEED_MORE_DOCS - Admin meminta dokumen tambahan
  const needMoreDocs = state === "NEED_MORE_DOCS";

  return (
    <section aria-labelledby="verification-title" className={CARD_CLASS}>
      <div className="flex items-center justify-between">
        <span className={`
          inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label font-semibold border ${
            needMoreDocs
              ? "bg-info-bg text-info-ink border-info-border"
              : "bg-[#E2E8F0] text-[#334155] border-[#CBD5E1]"
          }
        `}>
          {needMoreDocs ? "Perlu dokumen tambahan" : "Belum diajukan"}
        </span>
      </div>
      <h3 id="verification-title" className="font-h3 text-h3 text-[#0F172A] mt-3">
        {needMoreDocs
          ? "Admin meminta dokumen tambahan"
          : "Unggah berkas legalitas organisasi"}
      </h3>
      <p className="font-body text-body text-text-muted mt-1">
        {needMoreDocs
          ? "Unggah dokumen tambahan yang diminta admin, lalu kirim ulang pengajuan."
          : "Silakan unggah dokumen SK kepengurusan dan surat rekomendasi untuk diverifikasi."}
      </p>

      {needMoreDocs && verification.current?.notes ? (
        <Alert tone="info" title="Catatan admin" className="mt-4">
          {verification.current.notes}
        </Alert>
      ) : null}

      {verification.canSubmit ? (
        <div className="mt-5">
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
          className="mt-4"
        >
          Status verifikasi Anda belum memungkinkan pengajuan baru.
        </Alert>
      )}
    </section>
  );
}