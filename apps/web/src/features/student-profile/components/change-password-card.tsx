"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { PasswordField } from "@/components/shared/password-field";
import { ApiError } from "@/lib/api/errors";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useChangePassword } from "@/features/auth/hooks";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChangePasswordFormSchema } from "@ruang-tumbuh/shared";
import type { z } from "zod";

const SUCCESS_MESSAGE = "Kata sandi berhasil diubah. Sesi lain telah diakhiri.";

/**
 * Kartu "Ubah kata sandi" P-10 (F-05, A-10). `CURRENT_PASSWORD_INCORRECT`
 * dipetakan `applyServerErrors` ke field kata sandi lama, sedangkan pelanggaran
 * kebijakan dan konfirmasi ditangani skema bersama sebelum dikirim.
 *
 * Design-stitch exact match:
 * - Desktop: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/desktop/index.html`
 * - Mobile: `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/mobile-375/index.html`
 *
 * Desktop: p-6 gap-5, min-h-[44px] px-6 button, secondary style.
 * Mobile: p-4 gap-3, h-11 button, bg-surface text-text.
 */
interface ChangePasswordCardProps {
  mobile?: boolean;
}

export function ChangePasswordCard({ mobile = false }: ChangePasswordCardProps) {
  const mutation = useChangePassword();
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof ChangePasswordFormSchema>>({
    resolver: zodResolver(ChangePasswordFormSchema),
    mode: "onBlur",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      newPasswordConfirm: "",
    },
  });

  const onSubmit = handleSubmit(async (values: z.infer<typeof ChangePasswordFormSchema>) => {
    setNotice(null);
    setFormError(null);

    try {
      await mutation.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      reset();
      setNotice(SUCCESS_MESSAGE);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setFormError("Terlalu banyak percobaan. Coba lagi beberapa saat lagi.");
        return;
      }

      applyServerErrors(error, setError, setFormError);
    }
  });

  if (mobile) {
    return (
      <section
        aria-labelledby="profile-password-heading"
        className="bg-white rounded-xl p-4 shadow-sm space-y-4"
      >
        <h2 className="font-h4 text-h4 text-text font-semibold">Ubah kata sandi</h2>

        <form
          noValidate
          onSubmit={onSubmit}
          className="space-y-3"
        >
          {/* Kata sandi lama */}
          <PasswordField
            id="currentPassword"
            label="Kata sandi lama"
            autoComplete="current-password"
            placeholder="Masukkan kata sandi lama"
            error={errors.currentPassword?.message}
            disabled={isSubmitting}
            {...register("currentPassword")}
            className="w-full px-3.5 rounded-lg bg-white text-black font-body text-body placeholder:text-gray-400 focus:outline-none shadow-[inset_0_0_0_1px_#CBD5E1] focus:shadow-[inset_0_0_0_2px_#2563eb]"
          />
          {errors.currentPassword && (
            <p className="font-small text-small text-[#B91C1C]">{errors.currentPassword.message}</p>
          )}

          {/* Kata sandi baru */}
          <PasswordField
            id="newPassword"
            label="Kata sandi baru"
            autoComplete="new-password"
            showCriteria
            placeholder="Minimal 8 karakter"
            error={errors.newPassword?.message}
            disabled={isSubmitting}
            {...register("newPassword")}
            className="w-full px-3.5 rounded-lg bg-white text-black font-body text-body placeholder:text-gray-400 focus:outline-none shadow-[inset_0_0_0_1px_#CBD5E1] focus:shadow-[inset_0_0_0_2px_#2563eb]"
          />
          {errors.newPassword && (
            <p className="font-small text-small text-[#B91C1C]">{errors.newPassword.message}</p>
          )}

          {/* Konfirmasi kata sandi */}
          <PasswordField
            id="newPasswordConfirm"
            label="Konfirmasi kata sandi"
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru"
            error={errors.newPasswordConfirm?.message}
            disabled={isSubmitting}
            {...register("newPasswordConfirm")}
            className="w-full px-3.5 rounded-lg bg-white text-black font-body text-body placeholder:text-gray-400 focus:outline-none shadow-[inset_0_0_0_1px_#CBD5E1] focus:shadow-[inset_0_0_0_2px_#2563eb]"
          />
          {errors.newPasswordConfirm && (
            <p className="font-small text-small text-[#B91C1C]">{errors.newPasswordConfirm.message}</p>
          )}

          {/* Submit Button - Secondary style per design-stitch mobile */}
          <button
            type="submit"
            className="w-full h-11 bg-white border border-[#CBD5E1] text-black rounded-lg font-h4 text-h4 font-semibold shadow-[inset_0_0_0_1px_#CBD5E1] hover:bg-gray-50 active:bg-gray-100 transition-colors duration-150 flex items-center justify-center"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <svg aria-hidden="true" className="size-4 animate-spin" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" strokeOpacity="0.25" stroke="currentColor" strokeWidth="2" />
                  <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                Menyimpan...
              </span>
            ) : null}
            Simpan kata sandi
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
        </form>
      </section>
    );
  }

  // Desktop layout
  return (
    <section
      aria-labelledby="profile-password-heading"
      className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm flex flex-col gap-5"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-3">
          <svg className="size-6 text-[#2563EB]" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          <h2 id="profile-password-heading" className="text-[20px] leading-[28px] font-semibold text-[#0F172A]">
            Ubah kata sandi
          </h2>
        </div>
      </div>

      {/* Form */}
      <form
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col gap-5"
      >
        {/* Kata sandi lama */}
        <PasswordField
          id="currentPassword"
          label="Kata sandi lama"
          autoComplete="current-password"
          placeholder="Masukkan kata sandi lama"
          error={errors.currentPassword?.message}
          disabled={isSubmitting}
          {...register("currentPassword")}
        />

        {/* Kata sandi baru */}
        <PasswordField
          id="newPassword"
          label="Kata sandi baru"
          autoComplete="new-password"
          showCriteria
          placeholder="Minimal 8 karakter"
          error={errors.newPassword?.message}
          disabled={isSubmitting}
          {...register("newPassword")}
        />

        {/* Konfirmasi kata sandi */}
        <PasswordField
          id="newPasswordConfirm"
          label="Konfirmasi kata sandi"
          autoComplete="new-password"
          placeholder="Ulangi kata sandi baru"
          error={errors.newPasswordConfirm?.message}
          disabled={isSubmitting}
          {...register("newPasswordConfirm")}
        />

        {/* Submit Button - Secondary style per design-stitch */}
        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#0F172A] min-h-[44px] px-6 rounded-lg font-semibold text-[14px] transition-colors inline-flex items-center justify-center cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-[#CBD5E1]"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <svg aria-hidden="true" className="size-4 animate-spin" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" strokeOpacity="0.25" stroke="currentColor" strokeWidth="2" />
                  <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                Menyimpan...
              </span>
            ) : null}
            Simpan kata sandi
          </button>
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
}