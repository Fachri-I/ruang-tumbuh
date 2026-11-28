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
interface ProfileFormProps {
  profile: StudentProfile;
  mobile?: boolean;
}

export function ProfileForm({
  profile,
  mobile = false,
}: ProfileFormProps) {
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

  // Desktop card wrapper
  const desktopCard = (
    <section
      aria-labelledby="profile-data-heading"
      className="rounded-xl border border-border bg-surface p-6 shadow-sm flex flex-col gap-6"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between pb-3">
        <div className="flex items-center gap-3">
          <User aria-hidden="true" className="size-6 text-primary-ink" strokeWidth={1.75} />
          <h2 id="profile-data-heading" className="text-[20px] leading-[28px] font-semibold text-[#0F172A]">
            Data diri
          </h2>
        </div>
        <span className="text-[12px] leading-[16px] font-semibold text-[#64748B] uppercase tracking-wider">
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

          {/* Email - readonly with verification badge */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[14px] leading-[20px] font-semibold text-[#0F172A]">Email</label>
            <div className="min-h-[44px] px-3.5 rounded-lg bg-white px-3.5 flex items-center justify-between border border-[#CBD5E1] text-[14px] text-[#0F172A]">
              <span className="text-[14px] text-[#0F172A] select-all truncate pr-2">
                {profile.email}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-3 py-1 rounded-full font-micro font-semibold shrink-0",
                  isEmailVerified
                    ? "bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]"
                    : "bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309]"
                )}>
                  {isEmailVerified ? (
                    <>
                      <svg
                        className="w-3.5 h-3.5 text-[#047857] shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        viewBox="0 0 24 24"
                        aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>Terverifikasi</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-3.5 h-3.5 text-[#B45309] shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        viewBox="0 0 24 24"
                        aria-hidden="true">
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
        <div className="pt-2 flex">
          <Button
            type="submit"
            className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white min-h-[44px] px-6 rounded-lg font-semibold text-[14px] transition-colors inline-flex items-center justify-center cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : null}
            Simpan
          </Button>
        </div>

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

  // Mobile card wrapper (p-4 gap-3, h-11 inputs)
  const mobileCard = (
    <section
      aria-labelledby="profile-data-heading"
      className="bg-surface rounded-xl p-4 shadow-sm space-y-4"
    >
      <h2 className="font-h4 text-h4 text-text font-semibold">Data diri</h2>

      {/* Email Verification Banner (if not verified) */}
      {!isEmailVerified && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309]">
          <svg
            className="text-[20px] text-[#B45309] shrink-0"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            viewBox="0 0 24 24"
            aria-hidden="true">
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" x2="12" y1="9" y2="13" />
            <line x1="12" x2="12.01" y1="17" y2="17" />
          </svg>
          <span className="font-body text-body text-[#B45309]">Email Anda belum terverifikasi.</span>
        </div>
      )}

      <div className="space-y-3">
        {/* Nama Lengkap */}
        <div className="flex flex-col space-y-1.5">
          <label className="font-label text-label text-text font-semibold" htmlFor="fullName">
            Nama Lengkap
          </label>
          <input
            id="fullName"
            {...register("fullName")}
            type="text"
            autoComplete="name"
            placeholder="Masukkan nama lengkap"
            className={cn(
              "h-11 w-full px-3.5 rounded-lg bg-surface text-text font-body text-body placeholder:text-text-subtle focus:outline-none shadow-[inset_0_0_0_1px_#CBD5E1] focus:shadow-[inset_0_0_0_2px_#2563eb]",
              errors.fullName ? "border-[#B91C1C] text-[#B91C1C]" : "border border-[#CBD5E1]"
            )}
            aria-invalid={errors.fullName ? true : undefined}
            disabled={isSubmitting}
          />
          {errors.fullName && (
            <p className="font-small text-small text-[#B91C1C]">{errors.fullName.message}</p>
          )}
        </div>

        {/* NIM (opsional) */}
        <div className="flex flex-col space-y-1.5">
          <label className="font-label text-label text-text font-semibold" htmlFor="nim">
            NIM (opsional)
          </label>
          <input
            id="nim"
            {...register("nim")}
            type="text"
            autoComplete="off"
            placeholder="Masukkan NIM"
            className={cn(
              "h-11 w-full px-3.5 rounded-lg bg-surface text-text font-body text-body placeholder:text-text-subtle focus:outline-none shadow-[inset_0_0_0_1px_#CBD5E1] focus:shadow-[inset_0_0_0_2px_#2563eb]",
              errors.nim ? "border-[#B91C1C] text-[#B91C1C]" : "border border-[#CBD5E1]"
            )}
            aria-invalid={errors.nim ? true : undefined}
            disabled={isSubmitting}
          />
          {errors.nim && (
            <p className="font-small text-small text-[#B91C1C]">{errors.nim.message}</p>
          )}
        </div>

        {/* Email - readonly with verification badge */}
        <div className="flex flex-col space-y-1.5">
          <label className="font-label text-label text-text font-semibold">Email</label>
          <div className="h-11 w-full px-3.5 rounded-lg bg-canvas flex items-center justify-between shadow-[inset_0_0_0_1px_#CBD5E1]">
            <span className="font-body text-body text-text select-all truncate pr-2">
              {profile.email}
            </span>
            <span
              className={cn(
                  "inline-flex items-center gap-1 bg-[#ECFDF5] text-[#047857] px-2.5 py-0.5 rounded-full font-label text-label font-semibold shrink-0 shadow-[inset_0_0_0_1px_#A7F3D0]",
                  isEmailVerified
                    ? ""
                    : "bg-[#FFFBEB] text-[#B45309] shadow-[inset_0_0_0_1px_#FDE68A]"
                )}>
              {isEmailVerified ? (
                <>
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                    aria-hidden="true">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Terverifikasi</span>
                </>
              ) : (
                <>
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                    aria-hidden="true">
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
      <button
        type="submit"
        onClick={(e) => {
          e.preventDefault();
          void handleSubmit(async (values) => {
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
          })();
        }}
        className="w-full h-11 bg-primary-container text-on-primary rounded-lg font-h4 text-h4 font-semibold hover:bg-primary-hover active:bg-primary transition-colors duration-150 flex items-center justify-center"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin mr-2" />
        ) : null}
        Simpan
      </button>

      {/* Notices */}
      {notice && (
        <Alert tone="success" className="w-full">
          {notice}
        </Alert>
      )}
      {formError && (
        <Alert tone="warning" className="w-full">
          {formError}
        </Alert>
      )}
    </section>
  );

  return mobile ? mobileCard : desktopCard;
}

/** Banner verifikasi email di dalam kartu Data Diri (desktop) */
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
    <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309]">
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
        <span className="text-[14px] leading-[20px] font-medium">Email Anda belum terverifikasi.</span>
      </div>
      <button
        type="button"
        className="text-[13px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] px-2.5 py-1 rounded transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
          className={cn(
            "text-micro font-medium",
            feedback.kind === "sent"
              ? "text-success-ink"
              : feedback.kind === "rate-limited"
                ? "text-warning-ink"
                : "text-danger-ink"
          )}
        >
          {feedback.message}
        </p>
      ) : null}
    </div>
  );
}
