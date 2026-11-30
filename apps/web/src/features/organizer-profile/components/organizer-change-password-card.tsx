"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { ApiError } from "@/lib/api/errors";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useChangePassword } from "@/features/auth/hooks";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChangePasswordFormSchema } from "@ruang-tumbuh/shared";
import type { z } from "zod";
import { Eye, EyeOff, Lock, Check } from "lucide-react";

const SUCCESS_MESSAGE = "Kata sandi berhasil diubah. Sesi lain telah diakhiri.";

/**
 * Kartu "Ubah kata sandi" P-20 (F-05, A-10) untuk penyelenggara.
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-20_profil-penyelenggara/desktop/index.html
 *
 * Desktop: p-[var(--space-6)] gap-[var(--space-6)], h-11 pl-10 pr-10 inputs, primary submit button.
 */
export function OrganizerChangePasswordCard() {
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

  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const onSubmit = handleSubmit(
    async (values: z.infer<typeof ChangePasswordFormSchema>) => {
      setNotice(null);
      setFormError(null);

      try {
        await mutation.mutateAsync({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        });
        reset();
        setShowOld(false);
        setShowNew(false);
        setShowConfirm(false);
        setNotice(SUCCESS_MESSAGE);
      } catch (error) {
        if (error instanceof ApiError && error.status === 429) {
          setFormError("Terlalu banyak percobaan. Coba lagi beberapa saat lagi.");
          return;
        }

        applyServerErrors(error, setError, setFormError);
      }
    }
  );

  return (
    <section
      aria-labelledby="profile-password-heading"
      className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm flex flex-col gap-[var(--space-6)]"
    >
      <div className="flex items-center gap-3 pb-2 border-b border-border/60">
        <div className="w-10 h-10 rounded-xl bg-primary-soft border border-blue-100 flex items-center justify-center text-primary-ink">
          <Lock aria-hidden="true" className="w-5 h-5 text-primary" />
        </div>
        <h2 id="profile-password-heading" className="font-h3 text-h3 text-[#0F172A]">
          Ubah kata sandi
        </h2>
      </div>

      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        {/* Kata sandi lama */}
        <div className="flex flex-col gap-1.5">
          <label
            className="font-label text-label font-semibold text-on-surface"
            htmlFor="old-password"
          >
            Kata sandi lama
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-text-subtle flex items-center pointer-events-none">
              <Lock aria-hidden="true" className="w-4 h-4 text-text-subtle" />
            </span>
            <input
              {...register("currentPassword")}
              id="old-password"
              type={showOld ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface border border-border-strong text-body font-body text-on-surface placeholder:text-text-subtle focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all shadow-xs"
              disabled={isSubmitting}
              aria-invalid={errors.currentPassword ? true : undefined}
            />
            <button
              type="button"
              onClick={() => setShowOld(!showOld)}
              aria-label={showOld ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              className="absolute right-3 text-text-subtle hover:text-on-surface transition-colors cursor-pointer flex items-center"
            >
              {showOld ? (
                <EyeOff aria-hidden="true" className="w-4 h-4" />
              ) : (
                <Eye aria-hidden="true" className="w-4 h-4" />
              )}
            </button>
          </div>
          {errors.currentPassword && (
            <p className="font-small text-small text-danger" role="alert">
              {errors.currentPassword.message}
            </p>
          )}
        </div>

        {/* Kata sandi baru */}
        <div className="flex flex-col gap-1.5">
          <label
            className="font-label text-label font-semibold text-on-surface"
            htmlFor="new-password"
          >
            Kata sandi baru
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-text-subtle flex items-center pointer-events-none">
              <Lock aria-hidden="true" className="w-4 h-4 text-text-subtle" />
            </span>
            <input
              {...register("newPassword")}
              id="new-password"
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              placeholder="••••••••"
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface border border-border-strong text-body font-body text-on-surface placeholder:text-text-subtle focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all shadow-xs"
              disabled={isSubmitting}
              aria-invalid={errors.newPassword ? true : undefined}
            />
            <button
              type="button"
              onClick={() => setShowNew(!showNew)}
              aria-label={showNew ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              className="absolute right-3 text-text-subtle hover:text-on-surface transition-colors cursor-pointer flex items-center"
            >
              {showNew ? (
                <EyeOff aria-hidden="true" className="w-4 h-4" />
              ) : (
                <Eye aria-hidden="true" className="w-4 h-4" />
              )}
            </button>
          </div>
          {errors.newPassword && (
            <p className="font-small text-small text-danger" role="alert">
              {errors.newPassword.message}
            </p>
          )}
        </div>

        {/* Konfirmasi kata sandi */}
        <div className="flex flex-col gap-1.5">
          <label
            className="font-label text-label font-semibold text-on-surface"
            htmlFor="confirm-password"
          >
            Konfirmasi kata sandi
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-text-subtle flex items-center pointer-events-none">
              <Lock aria-hidden="true" className="w-4 h-4 text-text-subtle" />
            </span>
            <input
              {...register("newPasswordConfirm")}
              id="confirm-password"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              placeholder="••••••••"
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface border border-border-strong text-body font-body text-on-surface placeholder:text-text-subtle focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition-all shadow-xs"
              disabled={isSubmitting}
              aria-invalid={errors.newPasswordConfirm ? true : undefined}
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              aria-label={showConfirm ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              className="absolute right-3 text-text-subtle hover:text-on-surface transition-colors cursor-pointer flex items-center"
            >
              {showConfirm ? (
                <EyeOff aria-hidden="true" className="w-4 h-4" />
              ) : (
                <Eye aria-hidden="true" className="w-4 h-4" />
              )}
            </button>
          </div>
          {errors.newPasswordConfirm && (
            <p className="font-small text-small text-danger" role="alert">
              {errors.newPasswordConfirm.message}
            </p>
          )}
        </div>

        {/* Submit Button - Primary style per design-stitch */}
        <div className="pt-2 flex justify-start">
          <button
            type="submit"
            className="h-11 px-6 bg-primary text-white hover:bg-primary-hover rounded-xl font-body font-semibold text-body transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <svg
                  aria-hidden="true"
                  className="size-4 animate-spin"
                  viewBox="0 0 24 24"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    strokeOpacity="0.25"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <path
                    d="M12 2a10 10 0 0 1 10 10"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                Menyimpan...
              </span>
            ) : (
              <>
                <Check aria-hidden="true" className="w-4 h-4 text-white" />
                <span>Simpan kata sandi</span>
              </>
            )}
          </button>
        </div>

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