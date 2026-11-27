"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ResetPasswordFormSchema,
  type ResetPasswordForm as ResetPasswordValues,
} from "@ruang-tumbuh/shared";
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

  return (
    <section
      className="w-full max-w-[420px] bg-white rounded-2xl border border-border shadow-sm p-8 lg:rounded-[16px]"
    >
      <h1 className="font-bold text-text text-[28px] leading-9 mb-6">
        {heading}
      </h1>

      {isInvalid ? (
        <div className="flex flex-col gap-4">
          <div
            className="bg-danger-bg border border-danger-border rounded-lg p-3 flex items-center gap-2.5"
            role="alert"
          >
            <span className="material-symbols-outlined text-danger text-[20px] select-none">
              error
            </span>
            <span className="font-body text-sm font-medium text-danger leading-none">
              {TOKEN_INVALID_MESSAGE}
            </span>
          </div>

          <Link
            href="/forgot-password"
            className="text-center text-body font-semibold text-primary-ink hover:underline"
          >
            Minta tautan baru
          </Link>

          <Link
            href="/login"
            className="text-center text-body font-semibold text-primary-ink hover:underline"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      ) : isSuccess ? (
        <div className="flex flex-col gap-4">
          <div
            className="bg-success-bg border border-success-border rounded-lg p-3 flex items-center gap-2.5"
            role="alert"
          >
            <span className="material-symbols-outlined text-success-ink text-[20px] select-none">
              check_circle
            </span>
            <span className="font-body text-sm font-medium text-success-ink leading-none">
              Kata sandi berhasil diubah. Semua sesi lain telah diakhiri. Silakan
              masuk dengan kata sandi baru.
            </span>
          </div>

          <Button
            className="w-full min-h-[44px] rounded-xl bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-semibold text-sm flex items-center justify-center transition-colors shadow-sm"
            onClick={() => router.push("/login")}
          >
            Masuk
          </Button>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={onSubmit}
          className="flex flex-col gap-4"
        >
          {formError ? (
            <div
              className="bg-warning-bg border border-warning-border rounded-lg p-3 flex items-center gap-2.5"
              role="alert"
            >
              <span className="material-symbols-outlined text-warning-ink text-[20px] select-none">
                warning
              </span>
              <span className="font-body text-sm font-medium text-warning-ink leading-none">
                {formError}
              </span>
            </div>
          ) : null}

          {/* Field: Kata sandi baru */}
          <div className="flex flex-col">
            <label
              htmlFor="new-password"
              className="font-semibold text-body text-text mb-1.5"
            >
              Kata sandi baru
            </label>
            <div className="relative flex items-center">
              <input
                id="new-password"
                type={showPassword ? "text" : "password"}
                className="h-[44px] w-full rounded-[12px] bg-surface-container-low px-3.5 pr-11 font-body text-body text-text placeholder-text-subtle outline-none transition focus:bg-surface focus:shadow-[0_0_0_2px_rgba(37,99,235,0.25)]"
                placeholder="••••••••"
                autoComplete="new-password"
                aria-invalid={!!errors.newPassword}
                {...register("newPassword")}
              />
              <button
                type="button"
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                className="absolute right-3 flex h-7 w-7 items-center justify-center text-text-subtle transition hover:text-text"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <span className="material-symbols-outlined text-[20px]">visibility</span>
                ) : (
                  <span className="material-symbols-outlined text-[20px]">visibility_off</span>
                )}
              </button>
            </div>
            <p className="mt-1.5 text-sm text-text-subtle">
              Minimal 8 karakter, huruf dan angka.
            </p>
            {errors.newPassword && (
              <p className="mt-1.5 flex items-center gap-1.5 text-danger text-sm font-medium">
                <span className="material-symbols-outlined text-[16px]">error</span>
                <span>{errors.newPassword.message}</span>
              </p>
            )}
          </div>

          {/* Field: Konfirmasi kata sandi */}
          <div className="flex flex-col">
            <label
              htmlFor="confirm-password"
              className="font-semibold text-body text-text mb-1.5"
            >
              Konfirmasi kata sandi
            </label>
            <div className="relative flex items-center">
              <input
                id="confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                className={`h-[44px] w-full rounded-[12px] px-3.5 pr-11 font-body text-body text-text placeholder-text-subtle outline-none transition focus:bg-surface focus:shadow-[0_0_0_2px_rgba(37,99,235,0.25)] ${
                  hasPasswordMismatch
                    ? "bg-danger-bg shadow-[0_0_0_1.5px_#B91C1C] focus:shadow-[0_0_0_2px_#B91C1C]"
                    : "bg-surface-container-low"
                }`}
                placeholder="••••••••"
                autoComplete="new-password"
                {...register("newPasswordConfirm")}
              />
              <button
                type="button"
                aria-label={showConfirmPassword ? "Sembunyikan konfirmasi kata sandi" : "Tampilkan konfirmasi kata sandi"}
                className={`absolute right-3 flex h-7 w-7 items-center justify-center transition ${
                  hasPasswordMismatch
                    ? "text-danger hover:text-danger-hover"
                    : "text-text-subtle hover:text-text"
                }`}
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              >
                {showConfirmPassword ? (
                  <span className="material-symbols-outlined text-[20px]">visibility</span>
                ) : (
                  <span className="material-symbols-outlined text-[20px]">visibility_off</span>
                )}
              </button>
            </div>
            {hasPasswordMismatch && (
              <div className="mt-1.5 flex items-center gap-1.5 text-danger text-sm font-medium">
                <span className="material-symbols-outlined text-[16px] leading-none">
                  error
                </span>
                <span>Konfirmasi tidak cocok</span>
              </div>
            )}
            {errors.newPasswordConfirm && !hasPasswordMismatch && (
              <p className="mt-1.5 flex items-center gap-1.5 text-danger text-sm font-medium">
                <span className="material-symbols-outlined text-[16px]">error</span>
                <span>{errors.newPasswordConfirm.message}</span>
              </p>
            )}
          </div>

          {/* Primary Action */}
          <Button
            type="submit"
            className="mt-6 flex h-[44px] w-full items-center justify-center rounded-[12px] bg-primary-container font-semibold text-body text-on-primary transition hover:bg-primary-hover active:bg-primary-ink shadow-sm"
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
  );
}