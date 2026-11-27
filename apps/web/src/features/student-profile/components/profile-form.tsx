"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  UpdateStudentProfileRequestSchema,
} from "@ruang-tumbuh/shared";
import { LoaderCircle, User } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import type { StudentProfile } from "@/lib/types/contracts";
import { TextField } from "@/features/auth/components/text-field";
import { useUpdateStudentProfile } from "../hooks";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api/errors";
import { useResendVerification } from "@/features/auth/hooks";
import { formatCountdown, useCooldown } from "@/features/auth/use-cooldown";

type ProfileFormValues = z.input<typeof UpdateStudentProfileRequestSchema>;

const SAVED_MESSAGE = "Data diri tersimpan.";

type Feedback =
  | { kind: "sent"; message: string }
  | { kind: "rate-limited"; message: string }
  | { kind: "error"; message: string }
  | null;

/**
 * Kartu "Data diri" P-10 (F-16): nama dan NIM dapat diubah, email hanya baca
 * beserta lencana verifikasi. Nama kosong ditolak skema bersama sebelum
 * dikirim ke A-14. Banner verifikasi email muncul di dalam kartu jika belum
 * terverifikasi (state-email-belum-terverifikasi).
 *
 * Design-stitch exact match:
 * - Desktop: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/desktop/index.html`
 * - Mobile: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/mobile-375/index.html`
 * - Unverified: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/state-email-belum-terverifikasi/index.html`
 */
export function ProfileForm({ profile }: { profile: StudentProfile }) {
  const mutation = useUpdateStudentProfile();
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(UpdateStudentProfileRequestSchema),
    mode: "onBlur",
    defaultValues: {
      fullName: profile.fullName,
      nim: profile.nim ?? undefined,
    },
  });

  const isEmailVerified = !!profile.emailVerifiedAt;

  const onSubmit = handleSubmit(async (values) => {
    setNotice(null);
    setFormError(null);

    try {
      await mutation.mutateAsync(values);
      setNotice(SAVED_MESSAGE);
    } catch (error) {
      if (
        error instanceof Error &&
        "status" in error &&
        (error as { status: number }).status === 429
      ) {
        setFormError("Terlalu banyak percobaan. Coba lagi beberapa saat lagi.");
        return;
      }

      applyServerErrors(error, setError, setFormError);
    }
  });

  // ID Mahasiswa untuk display (gunakan NIM jika ada, fallback ke id)
  const studentId = profile.nim?.trim() || profile.id;

  return (
    <section
      aria-labelledby="profile-data-heading"
      className="rounded-xl border border-border bg-surface p-6 shadow-sm flex flex-col gap-6"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between pb-3">
        <div className="flex items-center gap-3">
          <User aria-hidden="true" className="size-6 text-primary-ink" strokeWidth={1.75} />
          <h2 id="profile-data-heading" className="text-h3 font-semibold text-text">
            Data diri
          </h2>
        </div>
        <span className="text-label font-medium text-text-muted">
          ID Mahasiswa: {studentId}
        </span>
      </div>

      {/* Email Verification Banner (if not verified) */}
      {!isEmailVerified && (
        <EmailVerificationBanner email={profile.email} />
      )}

      {/* Form */}
      <form
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Nama Lengkap */}
          <TextField
            id="fullName"
            label="Nama Lengkap"
            autoComplete="name"
            error={errors.fullName?.message}
            disabled={isSubmitting}
            {...register("fullName")}
          />

          {/* NIM (opsional) */}
          <TextField
            id="nim"
            label="NIM (opsional)"
            autoComplete="off"
            placeholder="Masukkan NIM"
            error={errors.nim?.message}
            disabled={isSubmitting}
            {...register("nim")}
          />

          {/* Program Studi - readonly display */}
          {/* Note: This field is shown in design-stitch desktop but not in API.
               We'll show it as readonly if available, otherwise skip. */}
          <div className="flex flex-col gap-1.5">
            <label className="text-label font-semibold text-text-muted">
              Program Studi
            </label>
            <div className="min-h-[44px] px-3.5 rounded-lg bg-surface-container-low flex items-center text-body text-text">
              <span className="text-text-muted">—</span>
            </div>
          </div>

          {/* Email - readonly with verification badge */}
          <div className="flex flex-col gap-1.5">
            <label className="text-label font-semibold text-text">Email</label>
            <div className="min-h-[44px] px-3.5 rounded-lg bg-canvas flex items-center justify-between border border-border">
              <span className="text-body text-text select-all truncate pr-2">
                {profile.email}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label font-semibold shrink-0",
                  isEmailVerified
                    ? "bg-success-bg text-success-ink border border-success-border"
                    : "bg-warning-bg text-warning-ink border border-warning-border"
                )}
              >
                {isEmailVerified ? (
                  <>
                    <svg
                      className="size-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Terverifikasi</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="size-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <line x1="12" x2="12" y1="9" y2="13" />
                      <line x1="12" x2="12.01" y1="17" y2="17" />
                      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    </svg>
                    <span>Belum terverifikasi</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          className="self-start w-full md:w-auto"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          Simpan
        </Button>

        {/* Notices */}
        {notice && (
          <Alert tone="success" className="w-full md:w-auto">
            {notice}
          </Alert>
        )}
        {formError && (
          <Alert tone="warning" className="w-full md:w-auto">
            {formError}
          </Alert>
        )}
      </form>
    </section>
  );
}

/** Banner verifikasi email di dalam kartu Data Diri */
function EmailVerificationBanner({ email }: { email: string }) {
  const resend = useResendVerification();
  const [cooldown, setCooldown] = useCooldown();
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function handleResend() {
    setFeedback(null);

    try {
      await resend.mutateAsync({ email });
      setCooldown(60);
      setFeedback({
        kind: "sent",
        message: "Tautan baru dikirim. Periksa kotak masuk Anda.",
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setCooldown(error.retryAfter ?? 60);
        setFeedback({
          kind: "rate-limited",
          message: "Terlalu banyak permintaan. Coba lagi nanti.",
        });

        return;
      }

      setFeedback({
        kind: "error",
        message:
          error instanceof ApiError
            ? error.message
            : "Terjadi kesalahan. Coba lagi.",
      });
    }
  }

  const disabled = cooldown > 0 || resend.isPending;

  return (
    <div className="flex flex-col gap-1.5 p-3.5 rounded-lg bg-warning-bg border border-warning-border text-warning-ink">
      <div className="flex items-center gap-2.5">
        <svg
          className="size-5 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" x2="12" y1="9" y2="13" />
          <line x1="12" x2="12.01" y1="17" y2="17" />
        </svg>
        <span className="text-body font-medium">Email Anda belum terverifikasi.</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          className="text-label font-semibold text-primary-container hover:bg-primary-soft px-2.5 py-1 rounded transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed self-start"
          onClick={handleResend}
          disabled={disabled}
          aria-busy={resend.isPending}
        >
          {resend.isPending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : cooldown > 0 ? (
            `Kirim ulang dalam ${formatCountdown(cooldown)}`
          ) : (
            "Kirim ulang tautan"
          )}
        </button>
        {feedback ? (
          <p
            role={feedback.kind === "sent" ? "status" : "alert"}
            className={
              feedback.kind === "sent"
                ? "text-micro font-medium text-success-ink"
                : feedback.kind === "rate-limited"
                  ? "text-micro font-medium text-warning-ink"
                  : "text-micro font-medium text-danger-ink"
            }
          >
            {feedback.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}