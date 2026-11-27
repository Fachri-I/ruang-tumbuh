"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  StudentSignupFormSchema,
  type StudentSignupForm as StudentSignupValues,
} from "@ruang-tumbuh/shared";
import { LoaderCircle, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useSignupStudent } from "../hooks";

/**
 * Form signup mahasiswa mobile (P-03) - design-stitch exact match.
 * Acuan visual: `docs/design-stitch/mahasiswa/P-03_daftar-akun/mobile-375/index.html` (variant Default)
 * Hanya 4 field: Nama lengkap, Email universitas, Kata sandi, Konfirmasi kata sandi.
 * Dengan toggle visibility untuk password, error states inline, card-based layout.
 */
export function StudentSignupFormMobile() {
  const router = useRouter();
  const mutation = useSignupStudent();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const [confirmError, setConfirmError] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
    watch,
  } = useForm<StudentSignupValues>({
    resolver: zodResolver(StudentSignupFormSchema),
    mode: "onBlur",
    defaultValues: {
      fullName: "",
      email: "",
      nim: "",
      password: "",
      passwordConfirm: "",
    },
  });

  watch("password");
  watch("passwordConfirm");

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setEmailError(false);
    setConfirmError(false);

    // Client-side validation for mobile error states
    if (!values.email || !values.email.includes("@")) {
      setEmailError(true);
      return;
    }
    if (values.password !== values.passwordConfirm) {
      setConfirmError(true);
      return;
    }

    try {
      const result = await mutation.mutateAsync({
        fullName: values.fullName,
        email: values.email,
        nim: null,
        password: values.password,
      });

      router.push(`/verify-email?email=${encodeURIComponent(result.email)}`);
    } catch (error) {
      applyServerErrors(error, setError, setFormError);
      // Check for specific server errors to show inline
      if (error && typeof error === "object" && "details" in error) {
        const details = (error as { details?: Array<{ field: string }> }).details;
        if (details?.some((d) => d.field === "email")) {
          setEmailError(true);
        }
        if (details?.some((d) => d.field === "passwordConfirm")) {
          setConfirmError(true);
        }
      }
    }
  });

  const togglePassword = () => setShowPassword(!showPassword);
  const toggleConfirmPassword = () => setShowConfirmPassword(!showConfirmPassword);

  // Input classes matching mobile design-stitch
  const inputClasses =
    "w-full h-11 px-3.5 rounded-xl bg-surface text-text font-body text-body placeholder:text-text-subtle shadow-sm focus:outline-none focus:shadow-md transition-all";
  const inputErrorClasses =
    "w-full h-11 px-3.5 rounded-xl bg-danger-bg text-danger font-body text-body focus:outline-none transition-all";
  const labelClasses = "font-label text-label text-text";

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4" id="register-form">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {/* Nama Lengkap */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="input-nama" className={labelClasses}>
          Nama lengkap
        </label>
        <input
          {...register("fullName")}
          id="input-nama"
          type="text"
          placeholder="Masukkan nama lengkap"
          autoComplete="name"
          className={errors.fullName ? inputErrorClasses : inputClasses}
          aria-invalid={errors.fullName ? true : undefined}
        />
        {errors.fullName && (
          <p className="flex items-center gap-1 mt-0.5 text-danger">
            <span className="material-symbols-outlined text-[14px]">error</span>
            <span className="font-small text-small text-danger">{errors.fullName.message}</span>
          </p>
        )}
      </div>

      {/* Email Universitas */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="input-email" className={labelClasses}>
          Email universitas
        </label>
        <div className="relative rounded-xl overflow-hidden shadow-sm" id="wrapper-email">
          <input
            {...register("email")}
            id="input-email"
            type="email"
            placeholder="nama@kampus.ac.id"
            autoComplete="email"
            className={emailError || errors.email ? inputErrorClasses : inputClasses}
            aria-invalid={emailError || errors.email ? true : undefined}
            onBlur={() => {
              const email = watch("email");
              if (email && !email.includes("@")) {
                setEmailError(true);
              } else {
                setEmailError(false);
              }
            }}
          />
        </div>
        <div className={`flex items-center gap-1 mt-0.5 ${emailError || errors.email ? "" : "hidden"}`} id="error-email">
          <span className="material-symbols-outlined text-danger text-[14px]">error</span>
          <span className="font-small text-small text-danger">
            {emailError ? "Email sudah terdaftar" : errors.email?.message}
          </span>
        </div>
      </div>

      {/* Kata Sandi */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="input-password" className={labelClasses}>
          Kata sandi
        </label>
        <div className="relative rounded-xl shadow-sm bg-surface">
          <input
            {...register("password")}
            id="input-password"
            type={showPassword ? "text" : "password"}
            placeholder="Minimal 8 karakter"
            autoComplete="new-password"
            className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-surface text-text font-body text-body placeholder:text-text-subtle focus:outline-none transition-all"
          />
          <button
            type="button"
            aria-label="Toggle password visibility"
            className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-text-subtle hover:text-text transition-colors"
            onClick={togglePassword}
          >
            <span className="material-symbols-outlined text-[20px]" id="icon-pwd">
              {showPassword ? "visibility_off" : "visibility"}
            </span>
          </button>
        </div>
        {errors.password && (
          <p className="flex items-center gap-1 mt-0.5 text-danger">
            <span className="material-symbols-outlined text-[14px]">error</span>
            <span className="font-small text-small text-danger">{errors.password.message}</span>
          </p>
        )}
      </div>

      {/* Konfirmasi Kata Sandi */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="input-confirm" className={labelClasses}>
          Konfirmasi kata sandi
        </label>
        <div className="relative rounded-xl shadow-sm bg-surface" id="wrapper-confirm">
          <input
            {...register("passwordConfirm")}
            id="input-confirm"
            type={showConfirmPassword ? "text" : "password"}
            placeholder="Ulangi kata sandi"
            autoComplete="new-password"
            className={confirmError || errors.passwordConfirm ? inputErrorClasses : "w-full h-11 pl-3.5 pr-11 rounded-xl bg-surface text-text font-body text-body placeholder:text-text-subtle focus:outline-none transition-all"}
            aria-invalid={confirmError || errors.passwordConfirm ? true : undefined}
          />
          <button
            type="button"
            aria-label="Toggle confirmation password visibility"
            className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-text-subtle hover:text-text transition-colors"
            onClick={toggleConfirmPassword}
          >
            <span className="material-symbols-outlined text-[20px]" id="icon-confirm">
              {showConfirmPassword ? "visibility_off" : "visibility"}
            </span>
          </button>
        </div>
        <div className={`flex items-center gap-1 mt-0.5 ${confirmError || errors.passwordConfirm ? "" : "hidden"}`} id="error-confirm">
          <span className="material-symbols-outlined text-danger text-[14px]">error</span>
          <span className="font-small text-small text-danger">
            {confirmError ? "Kata sandi tidak cocok" : errors.passwordConfirm?.message}
          </span>
        </div>
      </div>

      {/* Submit Button - mobile design-stitch: h-11, rounded-xl, bg-primary-container, text-on-primary, font-h4, shadow-sm */}
      <Button
        type="submit"
        id="btn-submit"
        className="w-full h-11 mt-2 rounded-xl bg-primary-container text-on-primary font-h4 text-h4 font-semibold flex items-center justify-center shadow-sm active:opacity-90 transition-all"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
      >
        {isSubmitting ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <>
            Daftar
            <ChevronRight aria-hidden="true" className="size-4" strokeWidth={2} />
          </>
        )}
      </Button>
    </form>
  );
}