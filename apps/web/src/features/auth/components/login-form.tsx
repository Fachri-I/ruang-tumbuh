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

export interface LoginFormProps {
  /** `?next=` dari P-02; hanya dipakai bila lolos `safeRedirect` (S-17). */
  next?: string | null;
}

/**
 * Form A-05 (F-04) - design-stitch exact match.
 * - Email/NIM input dengan chip akun demo
 * - Password input dengan toggle visibility
 * - Checkbox "Ingat saya" + link "Lupa kata sandi?"
 * - Tombol "Masuk" dengan ikon panah
 * Server menentukan jenis akun dari email. Pesan `INVALID_CREDENTIALS` selalu generik.
 */
export function LoginForm({ next }: LoginFormProps) {
  const router = useRouter();
  const mutation = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
  } = useForm<LoginRequest & { remember?: boolean }>({
    resolver: zodResolver(LoginRequestSchema.extend({ remember: z.boolean().optional() })),
    mode: "onBlur",
    defaultValues: { email: "", password: "", remember: false },
  });

  // Demo account chips
  const demoAccounts = [
    { label: "Mahasiswa", email: "mahasiswa@students.ac.id" },
    { label: "Penyelenggara", email: "penyelenggara@organisasi.ac.id" },
  ];

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      // Only send email and password to API (remember is client-side only)
      const account = await mutation.mutateAsync({
        email: values.email,
        password: values.password,
      });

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

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-[18px]">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {/* Email / NIM Field with Demo Chips */}
      <div className="flex flex-col gap-[8px]">
        <div className="flex items-center justify-between">
          <label htmlFor="login-email" className="text-[13.5px] font-semibold text-[#0F172A]">
            Email atau NIM
          </label>
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-normal text-[#94A3B8]">Akun demo:</span>
            {demoAccounts.map((account) => (
              <button
                key={account.label}
                type="button"
                onClick={() => setValue("email", account.email)}
                className="h-[26px] px-[10px] border border-[#2563EB] rounded-[6px] bg-white text-[12px] text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer font-normal"
              >
                {account.label}
              </button>
            ))}
          </div>
        </div>
        <input
          {...register("email")}
          id="login-email"
          type="text"
          placeholder="Masukkan email atau NIM"
          autoComplete="username"
          className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors ${
            errors.email
              ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
              : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          }`}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "login-email-error" : undefined}
        />
        {errors.email && (
          <p id="login-email-error" className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
            <TriangleExclamationPoint aria-hidden="true" className="size-4 shrink-0" />
            {errors.email.message}
          </p>
        )}
      </div>

      {/* Password Field with Toggle */}
      <div className="flex flex-col gap-[8px]">
        <label htmlFor="login-password" className="text-[13.5px] font-semibold text-[#0F172A]">
          Kata Sandi
        </label>
        <div className="relative">
          <input
            {...register("password")}
            id="login-password"
            type={showPassword ? "text" : "password"}
            placeholder="Masukkan kata sandi"
            autoComplete="current-password"
            className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] pr-[46px] text-[14px] outline-none transition-colors ${
              errors.password
                ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
                : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            }`}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "login-password-error" : undefined}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-[8px] flex items-center justify-center w-[34px] h-[34px] bg-transparent rounded-[8px] text-[#94A3B8] hover:text-[#2563EB] cursor-pointer"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="size-[18px]" strokeWidth={2} />
            ) : (
              <Eye aria-hidden="true" className="size-[18px]" strokeWidth={2} />
            )}
          </button>
        </div>
        {errors.password && (
          <p id="login-password-error" className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
            <TriangleExclamationPoint aria-hidden="true" className="size-4 shrink-0" />
            {errors.password.message}
          </p>
        )}
      </div>

      {/* Remember me + Forgot password */}
      <div className="flex items-center justify-between text-[14px] mt-[4px] mb-[24px]">
        <label className="flex items-center gap-[8px] cursor-pointer">
          <input
            type="checkbox"
            {...register("remember")}
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="size-4 accent-[#2563EB]"
            aria-describedby="remember-hint"
          />
          <span className="text-[#1E293B]">Ingat saya</span>
        </label>
        <Link
          href="/forgot-password"
          className="font-semibold text-[#2563EB] hover:underline"
        >
          Lupa kata sandi?
        </Link>
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        className="h-[52px] w-full rounded-[12px] bg-[#2563EB] text-white text-[15px] font-semibold shadow-[0_6px_16px_rgba(37,99,235,0.28)] hover:bg-[#1D4ED8] active:translate-y-[1px] transition-colors flex items-center justify-center gap-2"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
      >
        {isSubmitting ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <>
            Masuk
            <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2} />
          </>
        )}
      </Button>
    </form>
  );
}