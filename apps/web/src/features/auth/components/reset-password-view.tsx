"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ResetPasswordFormSchema,
  type ResetPasswordForm as ResetPasswordValues,
} from "@ruang-tumbuh/shared";
import { AlertCircle, CheckCircle2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useResetPassword } from "../hooks";

type Status = "form" | "success" | "invalid";

const TOKEN_INVALID_MESSAGE =
  "Tautan pengaturan ulang kata sandi tidak valid atau sudah kedaluwarsa.";

/**
 * P-07 (F-05): kata sandi baru dengan kriteria dan konfirmasi. Token dibaca
 * dari query lalu dibuang dari URL dengan `history.replaceState` (S-05);
 * halaman memakai `Referrer-Policy: no-referrer` dari `next.config.ts`. A-09
 * tidak membuat sesi, sehingga sukses mengarahkan pengguna ke P-04.
 *
 * Desain mengikuti:
 * - Desktop: `docs/design-stitch/mahasiswa/P-07_reset-kata-sandi/desktop/index.html`
 * - Mobile: `docs/design-stitch/mahasiswa/P-07_reset-kata-sandi/mobile-375/index.html`
 *
 * Desktop Card: bg-surface rounded-[16px] p-8 shadow-sm max-w-[420px]
 * Mobile: single column, fields h-[44px] rounded-xl bg-surface,
 * tombol h-[44px] rounded-xl bg-primary-container text-on-primary font-h4
 */
export function ResetPasswordView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const mutation = useResetPassword();
  const [status, setStatus] = useState<Status>(token ? "form" : "invalid");
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(ResetPasswordFormSchema),
    mode: "onBlur",
    defaultValues: {
      token: token ?? "",
      newPassword: "",
      newPasswordConfirm: "",
    },
  });

  useEffect(() => {
    if (!token) return;

    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [token]);

  const onSubmit = handleSubmit(async (values) => {
    if (!token) {
      setStatus("invalid");
      return;
    }

    setFormError(null);

    try {
      await mutation.mutateAsync({
        token,
        newPassword: values.newPassword,
      });
      setStatus("success");
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === "TOKEN_INVALID_OR_EXPIRED"
      ) {
        setStatus("invalid");
        return;
      }

      if (error instanceof ApiError && error.status === 429) {
        setFormError(
          "Terlalu banyak permintaan. Coba lagi beberapa saat lagi.",
        );
        return;
      }

      applyServerErrors(error, setError, setFormError);
    }
  });

  const heading =
    status === "success"
      ? "Kata sandi diperbarui"
      : status === "invalid"
        ? "Tautan tidak valid"
        : "Atur kata sandi baru";

  const isInvalid = status === "invalid";
  const isSuccess = status === "success";

  // Password mismatch error from validation
  const hasPasswordMismatch = errors.newPasswordConfirm?.message === "Kata sandi tidak cocok";

  // ============================================================
  // DESKTOP - max-w-[420px] card with rounded-[16px]
  // ============================================================
  return (
    <>
      {/* Desktop Card - hidden on mobile */}
      <section
        className="flex w-full flex-col lg:rounded-[16px] lg:bg-surface lg:p-8 lg:shadow-sm"
      >
        {/* Heading hidden on mobile - AuthSplitLayout provides title in card */}
        <h1 className="font-bold text-[#0F172A] text-[28px] leading-9 mb-6 hidden lg:block">
          {heading}
        </h1>

        {isInvalid ? (
          <div className="flex flex-col gap-4">
            <div
              className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 flex items-center gap-2.5"
              role="alert"
            >
              <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-[#B91C1C]" />
              <span className="font-body text-sm font-medium text-[#B91C1C] leading-none">
                {TOKEN_INVALID_MESSAGE}
              </span>
            </div>

            <Link
              href="/forgot-password"
              className="text-center text-sm font-semibold text-[#1D4ED8] hover:underline block"
            >
              Minta tautan baru
            </Link>

            <Link
              href="/login"
              className="text-center text-sm font-semibold text-[#1D4ED8] hover:underline block"
            >
              Kembali ke halaman masuk
            </Link>
          </div>
        ) : isSuccess ? (
          <div className="flex flex-col gap-4">
            <div
              className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg p-3 flex items-center gap-2.5"
              role="alert"
            >
              <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-[#047857]" />
              <span className="font-body text-sm font-medium text-[#047857] leading-none">
                Kata sandi berhasil diubah. Semua sesi lain telah diakhiri. Silakan
                masuk dengan kata sandi baru.
              </span>
            </div>

            <Button
              className="w-full min-h-[44px] rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold text-sm flex items-center justify-center transition-colors shadow-sm"
              onClick={() => router.push("/login")}
            >
              Masuk
            </Button>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={onSubmit}
            className="flex flex-col gap-4 mt-6"
          >
            {formError ? (
              <div
                className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3 flex items-center gap-2.5"
                role="alert"
              >
                <TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-[#B45309]" />
                <span className="font-body text-sm font-medium text-[#B45309] leading-none">
                  {formError}
                </span>
              </div>
            ) : null}

            {/* Field: Kata sandi baru */}
            <div className="flex flex-col">
              <label
                htmlFor="new-password"
                className="font-semibold text-sm text-[#0F172A] mb-1.5"
              >
                Kata sandi baru
              </label>
              <div className="relative flex items-center">
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  className="h-[44px] w-full rounded-[12px] bg-[#eaedff] px-3.5 pr-11 font-body text-sm text-[#0F172A] placeholder-[#64748B] outline-none transition focus:bg-surface focus:shadow-[0_0_0_2px_rgba(37,99,235,0.25)]"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  aria-invalid={!!errors.newPassword}
                  {...register("newPassword")}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute right-3 flex h-7 w-7 items-center justify-center text-[#64748B] transition hover:text-[#0F172A]"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <svg className="h-5 w-5 stroke-[1.5]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                      <path d="m9.88 9.88 4.24 4.24" />
                      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                      <line x1="2" y1="2" x2="22" y2="22" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    </svg>
                  ) : (
                    <svg className="h-5 w-5 stroke-[1.5]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-[#64748B]">
                Minimal 8 karakter, huruf dan angka.
              </p>
              {errors.newPassword && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[#B91C1C] text-sm font-medium">
                  <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                  <span>{errors.newPassword.message}</span>
                </p>
              )}
            </div>

            {/* Field: Konfirmasi kata sandi */}
            <div className="flex flex-col">
              <label
                htmlFor="confirm-password"
                className="font-semibold text-sm text-[#0F172A] mb-1.5"
              >
                Konfirmasi kata sandi
              </label>
              <div className="relative flex items-center">
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  className={`h-[44px] w-full rounded-[12px] px-3.5 pr-11 font-body text-sm text-[#0F172A] placeholder-[#64748B] outline-none transition focus:bg-surface focus:shadow-[0_0_0_2px_rgba(37,99,235,0.25)] ${hasPasswordMismatch ? "bg-[#FEF2F2] shadow-[0_0_0_1.5px_#B91C1C] focus:shadow-[0_0_0_2px_#B91C1C]" : "bg-[#eaedff]"}`}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  {...register("newPasswordConfirm")}
                />
                <button
                  type="button"
                  aria-label={showConfirmPassword ? "Sembunyikan konfirmasi kata sandi" : "Tampilkan konfirmasi kata sandi"}
                  className={`absolute right-3 flex h-7 w-7 items-center justify-center transition ${hasPasswordMismatch ? "text-[#B91C1C] hover:text-[#991B1B]" : "text-[#64748B] hover:text-[#0F172A]"}`}
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? (
                    <svg className="h-5 w-5 stroke-[1.5]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                      <path d="m9.88 9.88 4.24 4.24" />
                      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                      <line x1="2" y1="2" x2="22" y2="22" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    </svg>
                  ) : (
                    <svg className="h-5 w-5 stroke-[1.5]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              {hasPasswordMismatch && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[#B91C1C] text-sm font-medium">
                  <svg className="h-4 w-4 shrink-0 stroke-[1.5]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" x2="12" y1="8" y2="12" />
                    <line x1="12" x2="12.01" y1="16" y2="16" />
                  </svg>
                  <span>Konfirmasi tidak cocok</span>
                </div>
              )}
              {errors.newPasswordConfirm && !hasPasswordMismatch && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[#B91C1C] text-sm font-medium">
                  <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                  <span>{errors.newPasswordConfirm.message}</span>
                </p>
              )}
            </div>

            {/* Primary Action */}
            <Button
              type="submit"
              className="mt-6 flex h-[44px] w-full items-center justify-center rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold text-sm transition-colors shadow-sm"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <svg
                    aria-hidden="true"
                    className="size-4 animate-spin mr-2"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                    <path d="M12 2a10 10 0 0 1 10 10" strokeOpacity="1" />
                  </svg>
                  Memproses...
                </>
              ) : (
                "Simpan kata sandi"
              )}
            </Button>
          </form>
        )}
      </section>

    </>
  );
}
