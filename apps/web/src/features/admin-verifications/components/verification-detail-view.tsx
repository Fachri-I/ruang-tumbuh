"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Inbox } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { useAdminVerificationDetail } from "../hooks";
import { AdminVerificationDocumentList } from "./admin-verification-document-list";
import { AdminVerificationHistory } from "./admin-verification-history";
import { AdminVerificationIdentityCard } from "./admin-verification-identity-card";
import { DecisionCard } from "./decision-card";

function DetailSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid grid-cols-1 gap-[var(--space-6)] lg:grid-cols-12"
    >
      <span className="sr-only">Memuat pengajuan…</span>
      <div
        aria-hidden="true"
        className="flex flex-col gap-[var(--space-4)] lg:col-span-8"
      >
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
          >
            <div className="h-6 w-1/3 animate-pulse rounded bg-border" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-border" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-border" />
          </div>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm lg:col-span-4"
      >
        <div className="h-6 w-1/2 animate-pulse rounded bg-border" />
        <div className="h-24 w-full animate-pulse rounded bg-border" />
        <div className="h-11 w-full animate-pulse rounded bg-border" />
      </div>
    </div>
  );
}

/**
 * P-16 (UIUX P-16): dua kolom. Kiri identitas organisasi, daftar berkas
 * (Pratinjau + Tandai valid), dan riwayat pengajuan; kanan kartu Keputusan
 * yang lengket di desktop dan turun ke bawah pada mobile.
 */
export function VerificationDetailView({
  verificationId,
}: {
  verificationId: string;
}) {
  const detail = useAdminVerificationDetail(verificationId);
  const [validIds, setValidIds] = useState<ReadonlySet<string>>(new Set());
  const data = detail.data;

  const allDocumentsValid =
    data !== undefined &&
    data.documents.length > 0 &&
    data.documents.every(
      (document) => !document.purged && validIds.has(document.id),
    );

  function toggleValid(documentId: string) {
    setValidIds((current) => {
      const next = new Set(current);

      if (next.has(documentId)) {
        next.delete(documentId);
      } else {
        next.add(documentId);
      }

      return next;
    });
  }

  function markUnavailable(documentId: string) {
    setValidIds((current) => {
      if (!current.has(documentId)) return current;

      const next = new Set(current);
      next.delete(documentId);

      return next;
    });
  }

  const notFound =
    detail.error instanceof ApiError && detail.error.status === 404;

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      <div className="flex flex-col gap-[var(--space-3)]">
        <Link
          href="/verifications"
          className="inline-flex w-fit items-center gap-[var(--space-1)] text-small font-semibold text-primary-ink underline-offset-2 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Kembali ke antrean
        </Link>
        <h1 className="text-balance text-h1 font-bold tracking-tight text-text">
          {data ? `Review: ${data.organization.name}` : "Review verifikasi"}
        </h1>
      </div>

      <div className="mt-[var(--space-6)]">
        {detail.isPending && !data ? (
          <DetailSkeleton />
        ) : notFound ? (
          <EmptyState
            icon={<Inbox aria-hidden="true" className="size-6" />}
            title="Pengajuan tidak ditemukan"
            description="Pengajuan ini tidak ada atau sudah tidak dapat diakses."
            action={
              <Link href="/verifications" className={buttonVariants()}>
                Kembali ke antrean
              </Link>
            }
          />
        ) : detail.isError && !data ? (
          <ErrorState
            error={
              detail.error instanceof ApiError
                ? detail.error
                : { message: "Gagal memuat pengajuan. Coba lagi." }
            }
            onRetry={() => void detail.refetch()}
          />
        ) : data ? (
          <div className="grid grid-cols-1 items-start gap-[var(--space-6)] lg:grid-cols-12">
            <div className="flex flex-col gap-[var(--space-6)] lg:col-span-8">
              {data.status !== "PENDING" ? (
                <Alert tone="info" title="Pengajuan sudah diputuskan">
                  Halaman ini hanya menampilkan hasil keputusan; tidak ada
                  tindakan yang tersedia.
                </Alert>
              ) : null}

              <AdminVerificationIdentityCard detail={data} />

              <section
                aria-labelledby="admin-documents-heading"
                className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] border-b border-border pb-[var(--space-4)]">
                  <h2
                    id="admin-documents-heading"
                    className="flex items-center gap-[var(--space-2)] text-h3 font-semibold text-text"
                  >
                    <FileText
                      aria-hidden="true"
                      className="size-5 text-text-subtle"
                    />
                    Berkas
                  </h2>
                  <span className="text-small text-text-subtle">
                    {data.documents.length} lampiran dokumen
                  </span>
                </div>

                <div className="mt-[var(--space-2)]">
                  <AdminVerificationDocumentList
                    verificationId={verificationId}
                    documents={data.documents}
                    validIds={validIds}
                    onToggleValid={toggleValid}
                    onDocumentUnavailable={markUnavailable}
                    readOnly={data.status !== "PENDING"}
                  />
                </div>
              </section>

              <AdminVerificationHistory detail={data} />
            </div>

            <div className="lg:sticky lg:top-24 lg:col-span-4">
              <DecisionCard
                detail={data}
                allDocumentsValid={allDocumentsValid}
              />
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
