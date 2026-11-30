"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  StudentSignupFormSchema,
  type StudentSignupForm as StudentSignupValues,
} from "@ruang-tumbuh/shared";
import { LoaderCircle, ChevronRight, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useSignupStudent } from "../hooks";

/**
 * Form signup mahasiswa (P-03) - design-stitch exact match.
 * Field: Nama Lengkap, Email Kampus, Kata Sandi, Konfirmasi Kata Sandi,
 * Asal Kampus (select), Fakultas, Program Studi.
 * Tombol "Daftar" dengan ikon panah.
 * Note: API hanya menerima fullName, email, nim (nullable), password.
 * Field tambahan design-stitch (campus, faculty, major) disimpan lokal.
 */
export function StudentSignupForm() {
  const router = useRouter();
  const mutation = useSignupStudent();
  const [formError, setFormError] = useState<string | null>(null);

  // Local state for design-stitch fields not in API schema
  const [campus, setCampus] = useState("");
  const [faculty, setFaculty] = useState("");
  const [major, setMajor] = useState("");

  // Password visibility state
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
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

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const result = await mutation.mutateAsync({
        fullName: values.fullName,
        email: values.email,
        nim: null, // Design-stitch doesn't have NIM field, send null
        password: values.password,
      });

      router.push(`/verify-email?email=${encodeURIComponent(result.email)}`);
    } catch (error) {
      applyServerErrors(error, setError, setFormError);
    }
  });

  // Daftar kampus untuk select (sesuai design-stitch)
  const campusOptions = [
    "Universitas Islam Negeri Walisongo",
    "Universitas Diponegoro",
    "Universitas Gadjah Mada",
    "Institut Teknologi Bandung",
    "Lainnya",
  ];

  // Shared input classes matching design-stitch wide form
  const inputClasses =
    "h-[42px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors border-[#E2E8F0] focus:border-[#2563EB] focus:ring-[3px] focus:ring-[#2563EB]/15";
  const inputErrorClasses =
    "h-[42px] w-full border rounded-[10px] bg-white px-[16px] text-[14px] outline-none transition-colors border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[3px] focus:ring-[#B91C1C]/20";
  const selectClasses =
    "h-[42px] w-full border rounded-[10px] bg-white px-[16px] pr-[42px] text-[14px] outline-none transition-colors appearance-none border-[#E2E8F0] focus:border-[#2563EB] focus:ring-[3px] focus:ring-[#2563EB]/15 bg-[url('data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2364748b%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-no-repeat bg-[right_14px_center]";

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-[14px]">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      {/* Row 1: Nama Lengkap + Email Kampus */}
      <div className="grid grid-cols-2 gap-[14px]">
        <div className="flex flex-col gap-[6px]">
          <label htmlFor="student-full-name" className="text-[12.5px] font-semibold text-[#0F172A]">
            Nama Lengkap
          </label>
          <input
            {...register("fullName")}
            id="student-full-name"
            type="text"
            placeholder="Nama lengkap Anda"
            autoComplete="name"
            className={errors.fullName ? inputErrorClasses : inputClasses}
            aria-invalid={errors.fullName ? true : undefined}
          />
          {errors.fullName && (
            <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
              {errors.fullName.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-[6px]">
          <label htmlFor="student-email" className="text-[12.5px] font-semibold text-[#0F172A]">
            Email Kampus
          </label>
          <input
            {...register("email")}
            id="student-email"
            type="email"
            placeholder="nama@students.ac.id"
            autoComplete="email"
            className={errors.email ? inputErrorClasses : inputClasses}
            aria-invalid={errors.email ? true : undefined}
          />
          {errors.email && (
            <p className="flex items-center gap-[4px] text-[13px] text-[#B91C1C]">
              {errors.email.message}
            </p>
          )}
        </div>
      </div>

      {/* Row 2: Kata Sandi + Konfirmasi Kata Sandi */}
      <div className="grid grid-cols-2 gap-[14px]">
        <div className="flex flex-col gap-[6px]">
          <label htmlFor="student-password" className="text-[12.5px] font-semibold text-[#0F172A]">
            Kata Sandi
          </label>
          <div className="relative">
            <input
              {...register("password")}
              id="student-password"
              type={showPassword ? "text" : "password"}
              placeholder="Minimal 8 karakter"
              autoComplete="new-password"
              className={`${errors.password ? inputErrorClasses : inputClasses} pr-11`}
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

        <div className="flex flex-col gap-[6px]">
          <label htmlFor="student-password-confirm" className="text-[12.5px] font-semibold text-[#0F172A]">
            Konfirmasi Kata Sandi
          </label>
          <div className="relative">
            <input
              {...register("passwordConfirm")}
              id="student-password-confirm"
              type={showPasswordConfirm ? "text" : "password"}
              placeholder="Ulangi kata sandi"
              autoComplete="new-password"
              className={`${errors.passwordConfirm ? inputErrorClasses : inputClasses} pr-11`}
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

      {/* Asal Kampus (select full width) */}
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="student-campus" className="text-[12.5px] font-semibold text-[#0F172A]">
          Asal Kampus
        </label>
        <select
          value={campus}
          onChange={(e) => setCampus(e.target.value)}
          id="student-campus"
          className={selectClasses}
        >
          <option value="">Pilih asal kampus</option>
          {campusOptions.map((campusOption) => (
            <option key={campusOption} value={campusOption}>
              {campusOption}
            </option>
          ))}
        </select>
      </div>

      {/* Row 3: Fakultas + Program Studi */}
      <div className="grid grid-cols-2 gap-[14px]">
        <div className="flex flex-col gap-[6px]">
          <label htmlFor="student-faculty" className="text-[12.5px] font-semibold text-[#0F172A]">
            Fakultas
          </label>
          <input
            id="student-faculty"
            type="text"
            value={faculty}
            onChange={(e) => setFaculty(e.target.value)}
            placeholder="Contoh: Fakultas Teknik"
            autoComplete="off"
            className={inputClasses}
          />
        </div>

        <div className="flex flex-col gap-[6px]">
          <label htmlFor="student-major" className="text-[12.5px] font-semibold text-[#0F172A]">
            Program Studi
          </label>
          <input
            id="student-major"
            type="text"
            value={major}
            onChange={(e) => setMajor(e.target.value)}
            placeholder="Contoh: Informatika"
            autoComplete="off"
            className={inputClasses}
          />
        </div>
      </div>

      {/* Submit Button - design-stitch exact match: height 48px, radius 12px, blue bg, shadow, arrow icon */}
      <Button
        type="submit"
        className="h-[48px] w-full rounded-[12px] bg-[#2563EB] text-white text-[15px] font-semibold shadow-[0_6px_16px_rgba(37,99,235,0.28)] hover:bg-[#1D4ED8] active:translate-y-[1px] transition-colors flex items-center justify-center gap-2"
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