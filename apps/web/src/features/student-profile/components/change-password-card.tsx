"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChangePasswordFormSchema,
  type ChangePasswordForm as ChangePasswordValues,
} from "@ruang-tumbuh/shared";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { PasswordField } from "@/components/shared/password-field";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useChangePassword } from "@/features/auth/hooks";

const SUCCESS_MESSAGE = "Kata sandi berhasil diubah. Sesi lain telah diakhiri.";

/**
 * Kartu "Ubah kata sandi" P-10 (F-05, A-10). `CURRENT_PASSWORD_INCORRECT`
 * dipetakan `applyServerErrors` ke field kata sandi lama, sedangkan pelanggaran
 * kebijakan dan konfirmasi ditangani skema bersama sebelum dikirim.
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
      className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-6)] shadow-sm"
    >
      <h2
        id="profile-password-heading"
        className="text-h3 font-bold tracking-tight text-text"
      >
        Ubah kata sandi
      </h2>

      <form
        noValidate
        onSubmit={onSubmit}
        className="mt-[var(--space-4)] flex flex-col gap-[var(--space-4)]"
      >
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {formError ? <Alert tone="warning">{formError}</Alert> : null}

        <PasswordField
          label="Kata sandi lama"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register("currentPassword")}
        />

        <PasswordField
          label="Kata sandi baru"
          autoComplete="new-password"
          showCriteria
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />

        <PasswordField
          label="Konfirmasi kata sandi"
          autoComplete="new-password"
          error={errors.newPasswordConfirm?.message}
          {...register("newPasswordConfirm")}
        />

        <Button
          type="submit"
          className="self-start"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          Simpan kata sandi
        </Button>
      </form>
    </section>
  );
}
