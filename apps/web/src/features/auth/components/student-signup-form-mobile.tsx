"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  StudentSignupFormSchema,
  type StudentSignupForm as StudentSignupValues,
} from "@ruang-tumbuh/shared";
import { LoaderCircle } from "lucide-react";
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
 * Role selector: Mahasiswa / Penyelenggara
 */
export function StudentSignupFormMobile() {
  const router = useRouter();
  const mutation = useSignupStudent();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const [confirmError, setConfirmError] = useState(false);
  const [role, setRole] = useState<"mahasiswa" | "penyelenggara">("mahasiswa");

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
    watch,
    setValue,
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

  const switchRole = (newRole: "mahasiswa" | "penyelenggara") => {
    setRole(newRole);
    // Reset form values when switching roles
    if (newRole === "penyelenggara") {
      setValue("fullName", "");
      setValue("email", "");
    } else {
      setValue("fullName", "");
      setValue("email", "");
    }
    setEmailError(false);
    setConfirmError(false);
    setFormError(null);
  };

  // Input classes matching mobile design-stitch
  const inputClasses =
    "w-full h-11 pl-10 pr-4 rounded-xl bg-canvas border border-border-strong text-text font-body text-body placeholder:text-text-subtle shadow-sm focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-soft transition-all";
  const inputErrorClasses =
    "w-full h-11 pl-10 pr-10 rounded-xl bg-danger-bg/40 border border-danger text-danger font-body text-body focus:outline-none transition-all";
  const labelClasses = "font-label text-label text-text font-semibold flex items-center justify-between";

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4" id="registerForm">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {/* Daftar Sebagai - Role Selector */}
      <div className="flex flex-col gap-2">
        <label className="font-label text-label text-text font-semibold">Daftar Sebagai</label>
        <div className="grid grid-cols-2 p-1 bg-canvas rounded-xl border border-border shadow-xs gap-1" role="radiogroup" aria-label="Pilih Peran Pendaftaran">
          <button
            id="roleBtnMahasiswa"
            type="button"
            onClick={() => switchRole("mahasiswa")}
            className={`h-11 flex items-center justify-center gap-2 rounded-lg font-label text-label font-medium transition-all ${
              role === "mahasiswa"
                ? "bg-surface text-primary-ink font-bold shadow-sm border border-border/40"
                : "bg-transparent text-text-muted hover:text-text"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">school</span>
            <span>Mahasiswa</span>
          </button>
          <button
            id="roleBtnPenyelenggara"
            type="button"
            onClick={() => switchRole("penyelenggara")}
            className={`h-11 flex items-center justify-center gap-2 rounded-lg font-label text-label font-medium transition-all ${
              role === "penyelenggara"
                ? "bg-surface text-primary-ink font-bold shadow-sm border border-border/40"
                : "bg-transparent text-text-muted hover:text-text"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">campaign</span>
            <span>Penyelenggara</span>
          </button>
        </div>
        <div
          id="roleBadgeWrapper"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
            role === "penyelenggara"
              ? "bg-cat-kepanitiaan-bg/50 border border-warning-border text-warning-ink"
              : "bg-primary-soft/60 border border-primary-fixed text-primary-ink"
          }`}
        >
          <span className="material-symbols-outlined text-[16px] shrink-0">info</span>
          <span
            id="roleBadgeText"
            className="font-micro text-micro font-medium leading-tight"
          >
            {role === "penyelenggara"
              ? "Mengelola dan mempublikasikan acara kampus"
              : "Mendaftar acara dan kepanitiaan kampus"}
          </span>
        </div>
      </div>

      {/* Nama Lengkap / Nama Organisasi */}
      <div className="flex flex-col gap-1.5">
        <label
          id="nameLabel"
          htmlFor="nameInput"
          className={labelClasses}
        >
          <span>{role === "penyelenggara" ? "Nama Organisasi / Lembaga" : "Nama Lengkap"}</span>
        </label>
        <div className="relative flex items-center">
          <div className="absolute left-3.5 pointer-events-none text-text-subtle">
            <svg
              id="nameIcon"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              {role === "penyelenggara" ? (
                <>
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="8.5" cy="7" r="4"></circle>
                  <line x1="20" y1="8" x2="20" y2="14"></line>
                  <line x1="23" y1="11" x2="17" y2="11"></line>
                </>
              ) : (
                <>
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                  <circle cx="12" cy="7" r="4"></circle>
                </>
              )}
            </svg>
          </div>
          <input
            {...register("fullName")}
            id="nameInput"
            type="text"
            placeholder={role === "penyelenggara" ? "e.g. BEM Fakultas, Himpunan Mahasiswa, UKM" : "Masukkan nama lengkap"}
            autoComplete={role === "penyelenggara" ? "organization" : "name"}
            className={errors.fullName ? inputErrorClasses : inputClasses}
            aria-invalid={errors.fullName ? true : undefined}
          />
        </div>
        {errors.fullName && (
          <p className="flex items-center gap-1 mt-0.5 text-danger">
            <span className="material-symbols-outlined text-[14px]">error</span>
            <span className="font-micro text-micro text-danger">{errors.fullName.message}</span>
          </p>
        )}
      </div>

      {/* Email Universitas / Email Resmi Penyelenggara */}
      <div className="flex flex-col gap-1.5">
        <label className={labelClasses} htmlFor="emailInput">
          <span id="emailLabelText">
            {role === "penyelenggara" ? "Email Resmi Penyelenggara" : "Email Universitas"}
          </span>
          <span
            id="emailHintText"
            className="font-micro text-micro text-text-subtle font-normal"
          >
            {role === "penyelenggara" ? "Contoh: sekretariat@himpunan.ac.id" : "Contoh: nama@kampus.ac.id"}
          </span>
        </label>
        <div className="relative flex items-center">
          <div className="absolute left-3.5 pointer-events-none text-text-subtle" id="emailIconWrap">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
              <polyline points="22,6 12,13 2,6"></polyline>
            </svg>
          </div>
          <input
            {...register("email")}
            id="emailInput"
            type="email"
            placeholder={role === "penyelenggara" ? "sekretariat@himpunan.ac.id" : "nama@kampus.ac.id"}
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
          <div className="absolute right-3 hidden text-danger pointer-events-none" id="emailErrIcon">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" x2="12" y1="8" y2="12"></line>
              <line x1="12" x2="12.01" y1="16" y2="16"></line>
            </svg>
          </div>
        </div>
        <div
          className={`flex items-center gap-1 mt-0.5 ${emailError || errors.email ? "" : "hidden"}`}
          id="emailFeedback"
        >
          <svg className="w-3.5 h-3.5 text-danger shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" x2="12" y1="8" y2="12"></line>
            <line x1="12" x2="12.01" y1="16" y2="16"></line>
          </svg>
          <span className="font-micro text-micro text-danger font-medium">
            {emailError ? "Email sudah terdaftar. Gunakan email lain atau masuk." : errors.email?.message}
          </span>
        </div>
      </div>

      {/* Kata Sandi */}
      <div className="flex flex-col gap-1.5">
        <label className={labelClasses} htmlFor="passwordInput">
          <span>Kata Sandi</span>
          <span className="font-micro text-micro text-text-subtle font-normal">Minimal 8 karakter</span>
        </label>
        <div className="relative flex items-center">
          <div className="absolute left-3.5 pointer-events-none text-text-subtle">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
              <rect height="11" rx="2" ry="2" width="18" x="3" y="11"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>
          <input
            {...register("password")}
            id="passwordInput"
            type={showPassword ? "text" : "password"}
            placeholder="Minimal 8 karakter"
            autoComplete="new-password"
            className="w-full h-11 pl-10 pr-11 rounded-xl bg-canvas border border-border-strong text-text font-body text-body placeholder:text-text-subtle shadow-sm focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-soft transition-all"
          />
          <button
            type="button"
            aria-label="Tampilkan atau sembunyikan kata sandi"
            className="absolute right-0 top-0 bottom-0 w-11 flex items-center justify-center text-text-subtle hover:text-text focus:outline-none"
            onClick={togglePassword}
          >
            <svg className="w-4 h-4" fill="none" id="pwdEyeIcon" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
              {showPassword ? (
                <>
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </>
              ) : (
                <>
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </>
              )}
            </svg>
          </button>
        </div>
        {errors.password && (
          <p className="flex items-center gap-1 mt-0.5 text-danger">
            <span className="material-symbols-outlined text-[14px]">error</span>
            <span className="font-micro text-micro text-danger">{errors.password.message}</span>
          </p>
        )}
      </div>

      {/* Konfirmasi Kata Sandi */}
      <div className="flex flex-col gap-1.5">
        <label className="font-label text-label text-text font-semibold" htmlFor="confirmPasswordInput">
          Konfirmasi Kata Sandi
        </label>
        <div className="relative flex items-center">
          <div className="absolute left-3.5 pointer-events-none text-text-subtle">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
              <rect height="11" rx="2" ry="2" width="18" x="3" y="11"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
          </div>
          <input
            {...register("passwordConfirm")}
            id="confirmPasswordInput"
            type={showConfirmPassword ? "text" : "password"}
            placeholder="Ulangi kata sandi"
            autoComplete="new-password"
            className={confirmError || errors.passwordConfirm ? inputErrorClasses : "w-full h-11 pl-10 pr-11 rounded-xl bg-canvas border border-border-strong text-text font-body text-body placeholder:text-text-subtle shadow-sm focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-soft transition-all"}
            aria-invalid={confirmError || errors.passwordConfirm ? true : undefined}
          />
          <button
            type="button"
            aria-label="Tampilkan atau sembunyikan konfirmasi kata sandi"
            className="absolute right-0 top-0 bottom-0 w-11 flex items-center justify-center text-text-subtle hover:text-text focus:outline-none"
            onClick={toggleConfirmPassword}
          >
            <svg className="w-4 h-4" fill="none" id="confirmEyeIcon" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
              {showConfirmPassword ? (
                <>
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </>
              ) : (
                <>
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </>
              )}
            </svg>
          </button>
        </div>
        <div
          className={`flex items-center gap-1 mt-0.5 ${confirmError || errors.passwordConfirm ? "" : "hidden"}`}
          id="confirmFeedback"
        >
          <svg className="w-3.5 h-3.5 text-danger shrink-0" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" x2="12" y1="8" y2="12"></line>
            <line x1="12" x2="12.01" y1="16" y2="16"></line>
          </svg>
          <span className="font-micro text-micro text-danger font-medium">
            {confirmError ? "Kata sandi tidak cocok. Mohon ulangi kembali." : errors.passwordConfirm?.message}
          </span>
        </div>
      </div>

      {/* Organizer Notice */}
      <div
        id="organizerNotice"
        className={`p-3 rounded-xl bg-info-bg border border-info-border flex items-start gap-2.5 ${role === "penyelenggara" ? "" : "hidden"}`}
      >
        <span className="material-symbols-outlined text-[18px] text-info-ink shrink-0 mt-0.5">verified_user</span>
        <div className="flex flex-col gap-0.5">
          <p className="font-label text-label font-semibold text-info-ink">Verifikasi Diperlukan</p>
          <p className="font-micro text-micro text-text-muted leading-relaxed">Penyelenggara akan diverifikasi oleh Admin sebelum acara dapat dipublikasikan.</p>
        </div>
      </div>

      {/* Submit Button - mobile design-stitch: h-11, rounded-xl, bg-primary-container, text-on-primary, font-h4, shadow-sm */}
      <Button
        type="submit"
        id="btnSubmitRegister"
        className="w-full h-11 rounded-xl bg-primary-container text-on-primary font-h4 text-h4 font-semibold shadow-sm hover:bg-primary-hover active:bg-cat-seminar-to transition-all flex items-center justify-center gap-2 mt-1 cursor-pointer"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
      >
        {isSubmitting ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <>
            <span id="submitBtnText">{role === "penyelenggara" ? "Daftar Sebagai Penyelenggara" : "Daftar Sebagai Mahasiswa"}</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24">
              <line x1="5" x2="19" y1="12" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </>
        )}
      </Button>
    </form>
  );
}