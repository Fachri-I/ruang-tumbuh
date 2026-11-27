"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ResetPasswordFormSchema,
  type ResetPasswordForm as ResetPasswordValues,
} from "@ruang-tumbuh/shared";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { PasswordField } from "@/components/shared/password-field";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useResetPassword } from "../hooks";

type Status = "form" | "success" | "invalid";

const TOKEN_INVALID_MESSAGE =
  "Tautan pengaturan ulang kata sandi tidak valid atau sudah kedaluwarsa.";

/**
 * P-07 (F-05): kata sandi baru dengan kriteria dan konfirmasi. Token dibaca
 * dari query lalu dibuang dari URL dengan `history.replaceState` (S-05);
 * halaman memakai `Referrer-Policy: no-referrer` dari `next.config.ts`. A-09
 * tidak membuat sesi, sehingga sukses mengarahkan pengguna ke P-04.
 */
export function ResetPasswordView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const mutation = useResetPassword();
  const [status, setStatus] = useState<Status>(token ? "form" : "invalid");
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(ResetPasswordFormSchema),
    mode: "onBlur",
    defaultValues: {
      token: token ?? "",
      newPassword: "",
      newPasswordConfirm: "",
    },
  });

  useEffect(() => {
    if (!token) return;

    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [token]);

  const onSubmit = handleSubmit(async (values) => {
    if (!token) {
      setStatus("invalid");

      return;
    }

    setFormError(null);

    try {
      await mutation.mutateAsync({
        token,
        newPassword: values.newPassword,
      });
      setStatus("success");
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === "TOKEN_INVALID_OR_EXPIRED"
      ) {
        setStatus("invalid");

        return;
      }

      if (error instanceof ApiError && error.status === 429) {
        setFormError(
          "Terlalu banyak permintaan. Coba lagi beberapa saat lagi.",
        );

        return;
      }

      applyServerErrors(error, setError, setFormError);
    }
  });

  const heading =
    status === "success"
      ? "Kata sandi diperbarui"
      : status === "invalid"
        ? "Tautan tidak valid"
        : "Atur kata sandi baru";

  return (
    <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-8)] shadow-sm">
      <h1 className="mb-[var(--space-6)] text-h2 font-bold tracking-tight text-text">
        {heading}
      </h1>

      {status === "invalid" ? (
        <div className="flex flex-col gap-[var(--space-4)]">
          <Alert tone="danger">{TOKEN_INVALID_MESSAGE}</Alert>

          <Link
            href="/forgot-password"
            className="text-center text-body font-semibold text-primary-ink underline-offset-2 hover:underline"
          >
            Minta tautan baru
          </Link>

          <Link
            href="/login"
            className="text-center text-body font-semibold text-primary-ink underline-offset-2 hover:underline"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      ) : null}

      {status === "success" ? (
        <div className="flex flex-col gap-[var(--space-4)]">
          <Alert tone="success">
            Kata sandi berhasil diubah. Semua sesi lain telah diakhiri. Silakan
            masuk dengan kata sandi baru.
          </Alert>

          <Button className="w-full" onClick={() => router.push("/login")}>
            Masuk
          </Button>
        </div>
      ) : null}

      {status === "form" ? (
        <form
          noValidate
          onSubmit={onSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          {formError ? <Alert tone="warning">{formError}</Alert> : null}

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
            className="mt-[var(--space-2)] w-full"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : null}
            Simpan kata sandi
          </Button>
        </form>
      ) : null}
    </section>
  );
}
