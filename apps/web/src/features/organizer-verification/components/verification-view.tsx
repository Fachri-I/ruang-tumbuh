"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/feedback/alert";
import { ErrorState } from "@/components/feedback/error-state";
import { useSession } from "@/features/auth/hooks";
import { ApiError } from "@/lib/api/errors";
import { useVerification } from "../hooks";
import { VerificationHistory } from "./verification-history";
import { VerificationStatusCard } from "./verification-status-card";

function VerificationSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-[var(--space-6)]"
    >
      <span className="sr-only">Memuat status verifikasi…</span>
      {[0, 1].map((card) => (
        <div
          key={card}
          aria-hidden="true"
          className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
        >
          <div className="h-5 w-32 animate-pulse rounded-full bg-border" />
          <div className="h-7 w-2/3 animate-pulse rounded bg-border" />
          <div className="h-4 w-full animate-pulse rounded bg-border" />
          <div className="h-11 w-40 animate-pulse rounded-[var(--radius-lg)] bg-border" />
        </div>
      ))}
    </div>
  );
}

/**
 * P-11 (FRONTEND 3.1, CSR): status verifikasi organisasi dari A-20, form
 * unggah A-22/A-21, dan riwayat pengajuan.
 */
export function VerificationView() {
  const verificationQuery = useVerification();
  const session = useSession();
  const [submitted, setSubmitted] = useState(false);

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <header className="flex flex-col gap-[var(--space-2)]">
        <span
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-primary-ink"
        >
          <ShieldCheck className="size-6" />
        </span>
        <h1 className="text-h1 font-bold tracking-tight text-text">
          Verifikasi organisasi
        </h1>
        <p className="max-w-2xl text-body text-text-muted">
          Unggah dokumen legalitas organisasi agar dapat membuat dan menerbitkan
          acara.
        </p>
      </header>

      <div className="mt-[var(--space-6)] flex max-w-[760px] flex-col gap-[var(--space-6)]">
        {submitted ? (
          <Alert tone="success" title="Pengajuan terkirim">
            Dokumen berhasil dikirim. Admin akan meninjau pengajuan Anda.
          </Alert>
        ) : null}

        {verificationQuery.isPending ? <VerificationSkeleton /> : null}

        {verificationQuery.isError ? (
          <ErrorState
            error={
              verificationQuery.error instanceof ApiError
                ? verificationQuery.error
                : { message: "Gagal memuat status verifikasi. Coba lagi." }
            }
            onRetry={() => void verificationQuery.refetch()}
          />
        ) : null}

        {verificationQuery.data ? (
          <>
            <VerificationStatusCard
              verification={verificationQuery.data}
              email={session.data?.email ?? null}
              onSubmitted={() => setSubmitted(true)}
            />
            <VerificationHistory history={verificationQuery.data.history} />
          </>
        ) : null}
      </div>
    </main>
  );
}
