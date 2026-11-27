"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChangePasswordFormSchema,
  type ChangePasswordForm as ChangePasswordValues,
} from "@ruang-tumbuh/shared";
import { LoaderCircle } from "lucide-react";
import { Lock } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { PasswordField } from "@/components/shared/password-field";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useChangePassword } from "@/features/auth/hooks";
import { cn } from "@/lib/utils";

const SUCCESS_MESSAGE = "Kata sandi berhasil diubah. Sesi lain telah diakhiri.";

/**
 * Kartu "Ubah kata sandi" P-10 (F-05, A-10). `CURRENT_PASSWORD_INCORRECT`
 * dipetakan `applyServerErrors` ke field kata sandi lama, sedangkan pelanggaran
 * kebijakan dan konfirmasi ditangani skema bersama sebelum dikirim.
 *
 * Design-stitch exact match (state-email-belum-terverifikasi desktop):
 * - Header: lock icon + "Ubah kata sandi"
 * - 3 fields: Kata sandi lama, Kata sandi baru, Konfirmasi kata sandi
 * - Submit button: secondary/outline style
 */
export function ChangePasswordCard() {
  const mutation = useChangePassword();
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(ChangePasswordFormSchema),
    mode: "onBlur",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      newPasswordConfirm: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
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

  return (
    <section
      aria-labelledby="profile-password-heading"
      className="rounded-xl border border-border bg-surface p-6 shadow-sm flex flex-col gap-6"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between pb-3">
        <div className="flex items-center gap-3">
          <Lock aria-hidden="true" className="size-6 text-primary-ink" strokeWidth={1.75} />
          <h2 id="profile-password-heading" className="text-h3 font-semibold text-text">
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
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="currentPassword"
            className="text-label font-semibold text-text"
          >
            Kata sandi lama
          </label>
          <PasswordField
            id="currentPassword"
            label="Kata sandi lama"
            autoComplete="current-password"
            placeholder="Masukkan kata sandi lama"
            error={errors.currentPassword?.message}
            disabled={isSubmitting}
            {...register("currentPassword")}
          />
        </div>

        {/* Kata sandi baru */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="newPassword"
            className="text-label font-semibold text-text"
          >
            Kata sandi baru
          </label>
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
        </div>

        {/* Konfirmasi kata sandi */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="newPasswordConfirm"
            className="text-label font-semibold text-text"
          >
            Konfirmasi kata sandi
          </label>
          <PasswordField
            id="newPasswordConfirm"
            label="Konfirmasi kata sandi"
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru"
            error={errors.newPasswordConfirm?.message}
            disabled={isSubmitting}
            {...register("newPasswordConfirm")}
          />
        </div>

        {/* Submit Button - Secondary style per design-stitch */}
        <div className="pt-2 flex">
          <Button
            type="submit"
            variant="secondary"
            className={cn(
              "min-h-[44px] px-6 rounded-lg font-semibold text-body transition-colors inline-flex items-center justify-center shadow-sm",
              isSubmitting && "cursor-wait"
            )}
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : null}
            Simpan kata sandi
          </Button>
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