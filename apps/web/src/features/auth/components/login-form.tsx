"use client";

import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoginRequestSchema, type LoginRequest } from "@ruang-tumbuh/shared";
import Link from "next/link";
import { LoaderCircle, ChevronRight, Eye, EyeOff, TriangleExclamationPoint } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { useRouteLoading } from "@/components/ui/route-loading-overlay";
import { ApiError } from "@/lib/api/errors";
import { safeRedirect } from "@/lib/auth/safe-redirect";
import { useLogin } from "../hooks";

/** Batas A-05 adalah 5 percobaan gagal per 10 menit (DESIGN_PLAN 3.8.1). */
const RATE_LIMITED_DEFAULT_MINUTES = 10;

/**
 * FRONTEND 6.3: `RATE_LIMITED` ditampilkan dengan menit dari `Retry-After`.
 * Tanpa header, dipakai batas bawaan A-05 (10 menit).
 */
export function rateLimitedLoginMessage(retryAfter?: number): string {
  const minutes =
    retryAfter && retryAfter > 0
      ? Math.max(1, Math.ceil(retryAfter / 60))
      : RATE_LIMITED_DEFAULT_MINUTES;

  return `Terlalu banyak percobaan masuk. Coba lagi dalam ${minutes} menit.`;
}

export type LoginFormVariant = "desktop" | "mobile";

export interface LoginFormProps {
  /** `?next=` dari P-02; hanya dipakai bila lolos `safeRedirect` (S-17). */
  next?: string | null;
  /** Variant tampilan: "desktop" (dengan demo chips) atau "mobile" (clean) */
  variant?: LoginFormVariant;
}

/**
 * Form A-05 (F-04) - design-stitch exact match.
 * Desktop: Email/NIM input dengan chip akun demo, subtitle, ChevronRight di tombol
 * Mobile: Email Kampus / Akun input dengan hint, tanpa demo chips, tombol "Masuk" saja
 * Server menentukan jenis akun dari email. Pesan `INVALID_CREDENTIALS` selalu generik.
 */
export function LoginForm({ next, variant = "desktop" }: LoginFormProps) {
  const router = useRouter();
  const { startLoading } = useRouteLoading();
  const mutation = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequest & { remember?: boolean }>({
    resolver: zodResolver(LoginRequestSchema.extend({ remember: z.boolean().optional() })),
    mode: "onBlur",
    defaultValues: { email: "", password: "", remember: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      // Only send email and password to API (remember is client-side only)
      const account = await mutation.mutateAsync({
        email: values.email,
        password: values.password,
      });

      startLoading("Berhasil masuk! Menyiapkan akun...");
      router.replace(safeRedirect(next, account.homePath));
    } catch (error) {
      if (error instanceof ApiError && error.code === "INVALID_CREDENTIALS") {
        setFormError("Email atau kata sandi salah");
        return;
      }

      if (error instanceof ApiError && error.code === "RATE_LIMITED") {
        setFormError(rateLimitedLoginMessage(error.retryAfter));
        return;
      }

      setFormError(
        error instanceof ApiError
          ? error.message
          : "Terjadi kesalahan. Coba lagi.",
      );
    }
  });

  const isMobile = variant === "mobile";

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-space-md">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {/* Email Field */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="login-email" className="font-label text-label text-text font-semibold flex items-center justify-between">
          <span>{isMobile ? "Email Kampus / Akun" : "Email atau NIM"}</span>
          {isMobile && (
            <span className="font-micro text-micro text-text-subtle font-normal">
              Contoh: npm@kampus.ac.id
            </span>
          )}
        </label>
        <div className="relative flex items-center">
          <div className="absolute left-3.5 pointer-events-none text-text-subtle">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          </div>
          <input
            {...register("email")}
            id="login-email"
            type="text"
            placeholder={isMobile ? "nama@email.com atau NPM" : "Masukkan email atau NIM"}
            autoComplete="username"
            className={`w-full h-11 pl-10 pr-space-md rounded-xl bg-canvas border text-text font-body text-body placeholder:text-text-subtle shadow-sm focus:outline-none transition-all ${
              errors.email
                ? "border-border-strong focus:border-primary-container focus:ring-2 focus:ring-primary-soft"
                : "border-border focus:border-primary-container focus:ring-2 focus:ring-primary-soft"
            }`}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "login-email-error" : undefined}
          />
        </div>
        {errors.email && (
          <p id="login-email-error" className="flex items-center gap-[4px] font-micro text-micro text-danger">
            <TriangleExclamationPoint aria-hidden="true" className="size-4 shrink-0" />
            {errors.email.message}
          </p>
        )}
      </div>

      {/* Password Field with Toggle */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="login-password" className="font-label text-label text-text font-semibold">
          Kata Sandi
        </label>
        <div className="relative">
          <input
            {...register("password")}
            id="login-password"
            type={showPassword ? "text" : "password"}
            placeholder="Masukkan kata sandi"
            autoComplete="current-password"
            className={`w-full h-11 pl-space-md pr-11 rounded-xl bg-canvas border text-text font-body text-body placeholder:text-text-subtle shadow-sm focus:outline-none transition-all ${
              errors.password
                ? "border-border-strong focus:border-primary-container focus:ring-2 focus:ring-primary-soft"
                : "border-border focus:border-primary-container focus:ring-2 focus:ring-primary-soft"
            }`}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "login-password-error" : undefined}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-3 flex items-center justify-center w-9 h-9 bg-transparent rounded-lg text-text-subtle hover:text-primary hover:bg-primary-soft/30 cursor-pointer"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="size-5" strokeWidth={2} />
            ) : (
              <Eye aria-hidden="true" className="size-5" strokeWidth={2} />
            )}
          </button>
        </div>
        {errors.password && (
          <p id="login-password-error" className="flex items-center gap-[4px] font-micro text-micro text-danger">
            <TriangleExclamationPoint aria-hidden="true" className="size-4 shrink-0" />
            {errors.password.message}
          </p>
        )}
      </div>

      {/* Remember me + Forgot password */}
      <div className="flex items-center justify-between text-[14px] mt-[4px]">
        <label className="flex items-center gap-[8px] cursor-pointer">
          <input
            type="checkbox"
            {...register("remember")}
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="size-4 accent-primary"
            aria-describedby="remember-hint"
          />
          <span className="text-text">Ingat saya</span>
        </label>
        <Link
          href="/forgot-password"
          className="font-semibold text-primary hover:underline"
        >
          Lupa kata sandi?
        </Link>
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        className={`w-full h-11 rounded-xl font-h4 text-h4 font-semibold shadow-sm transition-all flex items-center justify-center ${
          isSubmitting
            ? "bg-primary-container text-on-primary cursor-wait"
            : "bg-primary-container text-on-primary hover:bg-primary-hover active:bg-cat-seminar-to"
        }`}
        disabled={isSubmitting}
        aria-busy={isSubmitting}
      >
        {isSubmitting ? (
          <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
        ) : (
          <>
            Masuk
            {!isMobile && <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2} />}
          </>
        )}
      </Button>
    </form>
  );
}