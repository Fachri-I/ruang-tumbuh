"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  OrganizerSignupFormSchema,
  type OrganizerSignupForm as OrganizerSignupValues,
} from "@ruang-tumbuh/shared";
import {
  LoaderCircle,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useSignupOrganizer } from "../hooks";

/**
 * Form signup penyelenggara (P-03) - design-stitch exact match.
 * Single step: Data Organisasi (Nama, Jenis, Email, Nomor Kontak, Kampus Sasaran, Kata Sandi, Konfirmasi)
 * Legal document upload is now only in Organizer Dashboard > Verifikasi menu.
 */
export function OrganizerSignupForm() {
  const router = useRouter();
  const mutation = useSignupOrganizer();
  const [formError, setFormError] = useState<string | null>(null);

  // Password visibility state
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OrganizerSignupValues>({
    resolver: zodResolver(OrganizerSignupFormSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      email: "",
      password: "",
      passwordConfirm: "",
    },
  });

  const watchedValues = watch();

  // Validation
  const validateForm = useCallback((): string | null => {
    const name = watchedValues.name?.trim();
    const email = watchedValues.email?.trim().toLowerCase();
    const password = watchedValues.password;
    const passwordConfirm = watchedValues.passwordConfirm;

    if (!name || !email || !password || !passwordConfirm) {
      return "Lengkapi semua isian yang wajib.";
    }

    // Email format validation
    const at = email.indexOf("@");
    if (at <= 0 || at !== email.lastIndexOf("@") || email.indexOf(" ") !== -1) {
      return "Format email tidak valid.";
    }
    const domain = email.substring(at + 1);
    if (domain.indexOf(".") <= 0 || domain.charAt(domain.length - 1) === ".") {
      return "Format email tidak valid.";
    }

    // Block public email domains
    const blockedDomains = [
      "gmail.com",
      "yahoo.com",
      "yahoo.co.id",
      "outlook.com",
      "hotmail.com",
      "icloud.com",
      "live.com",
    ];
    if (blockedDomains.includes(domain)) {
      return "Gunakan email resmi instansi, bukan email pribadi.";
    }

    if (password.length < 8) {
      return "Kata sandi minimal 8 karakter.";
    }
    if (password !== passwordConfirm) {
      return "Konfirmasi kata sandi tidak sama.";
    }

    return null;
  }, [watchedValues]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    const error = validateForm();
    if (error) {
      setFormError(error);
      return;
    }

    try {
      const result = await mutation.mutateAsync({
        name: values.name,
        email: values.email,
        password: values.password,
      });

      // Navigate to verify-email page
      router.push(`/verify-email?email=${encodeURIComponent(result.email)}`);
    } catch (error) {
      applyServerErrors(error, setError, setFormError);
    }
  });

  const organizerTypes = [
    "Himpunan Mahasiswa",
    "BEM / DPM",
    "UKM",
    "Fakultas / Universitas",
    "Komunitas / Lembaga",
  ];

  const targetCampuses = [
    "Semua kampus",
    "Universitas Islam Negeri Walisongo",
    "Universitas Diponegoro",
  ];

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-[18px]">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {/* Row 1: Nama Penyelenggara + Jenis Penyelenggara */}
      <div className="grid grid-cols-2 gap-[14px]">
        <div className="flex flex-col gap-[8px]">
          <label htmlFor="org-name" className="text-[13.5px] font-semibold text-[#0F172A]">
            Nama Penyelenggara/Organisasi
          </label>
          <input
            {...register("name")}
            id="org-name"
            type="text"
            maxLength={150}
            placeholder="Nama resmi organisasi"
            autoComplete="organization"
            className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors ${
              errors.name
                ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
                : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            }`}
            aria-invalid={errors.name ? true : undefined}
          />
          {errors.name && (
            <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-[8px]">
          <label htmlFor="org-type" className="text-[13.5px] font-semibold text-[#0F172A]">
            Jenis Penyelenggara
          </label>
          <select
            id="org-type"
            className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'16'%20height%3D'16'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'%2364748b'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'm6%209%206%206%206-6'%2F%3E%3C%2Fsvg%3E")] bg-no-repeat bg-[right_14px_center] pr-[42px] border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15}`}
          >
            <option value="">Pilih jenis</option>
            {organizerTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Email Instansi */}
      <div className="flex flex-col gap-[8px]">
        <label htmlFor="org-email" className="text-[13.5px] font-semibold text-[#0F172A]">
          Email Instansi
        </label>
        <input
          {...register("email")}
          id="org-email"
          type="email"
          maxLength={150}
          placeholder="contoh@organisasi.ac.id"
          autoComplete="email"
          className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors ${
            errors.email
              ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
              : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          }`}
          aria-invalid={errors.email ? true : undefined}
        />
        {errors.email && (
          <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
            {errors.email.message}
          </p>
        )}
        <p className="text-[11px] text-[#94A3B8] leading-[1.5]">
          Gunakan email resmi instansi atau organisasi, bukan email pribadi seperti Gmail atau Yahoo. Contoh valid: kegiatan@kampus.ac.id.
        </p>
      </div>

      {/* Row 2: Nomor Kontak + Kampus Sasaran */}
      <div className="grid grid-cols-2 gap-[14px]">
        <div className="flex flex-col gap-[8px]">
          <label htmlFor="org-phone" className="text-[13.5px] font-semibold text-[#0F172A]">
            Nomor Kontak
          </label>
          <input
            id="org-phone"
            type="tel"
            maxLength={20}
            placeholder="08xxxxxxxxxx"
            autoComplete="tel"
            className="h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          />
        </div>

        <div className="flex flex-col gap-[8px]">
          <label htmlFor="org-target" className="text-[13.5px] font-semibold text-[#0F172A] flex items-center gap-[4px]">
            Kampus Sasaran <small className="font-normal text-[#94A3B8]">(opsional)</small>
          </label>
          <select
            id="org-target"
            className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'16'%20height%3D'16'%20viewBox%3D'0%200%2024%2024'%20fill%3D'none'%20stroke%3D'%2364748b'%20stroke-width%3D'2'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cpath%20d%3D'm6%209%206%206%206-6'%2F%3E%3C%2Fsvg%3E")] bg-no-repeat bg-[right_14px_center] pr-[42px] border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15}`}
          >
            <option value="">Pilih kampus sasaran</option>
            {targetCampuses.map((campus) => (
              <option key={campus} value={campus}>
                {campus}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 3: Kata Sandi + Konfirmasi */}
      <div className="grid grid-cols-2 gap-[14px]">
        <div className="flex flex-col gap-[8px]">
          <label htmlFor="org-password" className="text-[13.5px] font-semibold text-[#0F172A]">
            Kata Sandi
          </label>
          <div className="relative">
            <input
              {...register("password")}
              id="org-password"
              type={showPassword ? "text" : "password"}
              maxLength={100}
              placeholder="Minimal 8 karakter"
              autoComplete="new-password"
              className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] pr-11 text-[14px] outline-none transition-colors ${
                errors.password
                  ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
                  : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              }`}
              aria-invalid={errors.password ? true : undefined}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2 rounded"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <EyeOff className="size-5" aria-hidden="true" />
              ) : (
                <Eye className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-[8px]">
          <label htmlFor="org-password-confirm" className="text-[13.5px] font-semibold text-[#0F172A]">
            Konfirmasi Kata Sandi
          </label>
          <div className="relative">
            <input
              {...register("passwordConfirm")}
              id="org-password-confirm"
              type={showPasswordConfirm ? "text" : "password"}
              maxLength={100}
              placeholder="Ulangi kata sandi"
              autoComplete="new-password"
              className={`h-[46px] w-full border rounded-[10px] bg-white px-[16px] pr-11 text-[14px] outline-none transition-colors ${
                errors.passwordConfirm
                  ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20"
                  : "border-[#E2E8F0] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              }`}
              aria-invalid={errors.passwordConfirm ? true : undefined}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2 rounded"
              onClick={() => setShowPasswordConfirm((prev) => !prev)}
              aria-label={showPasswordConfirm ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={showPasswordConfirm}
            >
              {showPasswordConfirm ? (
                <EyeOff className="size-5" aria-hidden="true" />
              ) : (
                <Eye className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.passwordConfirm && (
            <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
              {errors.passwordConfirm.message}
            </p>
          )}
        </div>
      </div>

      {/* Info note about verification */}
      <div className="flex gap-[12px] p-[16px] border border-[#E2E8F0] rounded-[12px] bg-white mb-[4px]">
        <CheckCircle2 className="size-4 text-[#2563EB] mt-1 flex-shrink-0" aria-hidden="true" />
        <div className="text-[13px] text-[#1E293B] leading-[1.5]">
          <b className="text-[#0F172A] font-semibold">Setelah mendaftar:</b> Anda akan menerima email verifikasi. Setelah email terverifikasi, silakan masuk ke dashboard dan unggah dokumen legalitas di menu <b>Verifikasi</b> untuk mendapatkan status terverifikasi dan mulai membuat acara.
        </div>
      </div>

      {/* Daftar Button */}
      <Button
        type="submit"
        className="h-[50px] w-full rounded-[12px] bg-[#2563EB] text-white text-[15px] font-semibold shadow-[0_6px_16px_rgba(37,99,235,0.28)] hover:bg-[#1D4ED8] active:translate-y-[1px] transition-colors flex items-center justify-center gap-2"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
      >
        {isSubmitting ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <>
            Daftar & Verifikasi Email
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </>
        )}
      </Button>

      {/* Secure note */}
      <div className="flex items-center justify-center gap-[10px] text-center text-[14px] text-[#64748B] mt-[26px]">
        <div className="flex size-5 items-center justify-center flex-shrink-0">
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        </div>
        <span>Data Anda dienkripsi secara aman dan hanya digunakan untuk keperluan platform.</span>
      </div>
    </form>
  );
}