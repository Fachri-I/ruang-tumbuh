"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoginRequestSchema, type LoginRequest } from "@ruang-tumbuh/shared";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { PasswordField } from "@/components/shared/password-field";
import { Button } from "@/components/ui/button";
import { TextField } from "@/features/auth/components/text-field";
import { ApiError } from "@/lib/api/errors";
import { useAdminLogin } from "../hooks";

/** Batas A-35 adalah 5 percobaan gagal per 15 menit per email. */
const RATE_LIMITED_DEFAULT_MINUTES = 15;

/** `RATE_LIMITED` A-35 memakai menit dari `Retry-After` bila tersedia. */
export function rateLimitedAdminLoginMessage(retryAfter?: number): string {
  const minutes =
    retryAfter && retryAfter > 0
      ? Math.max(1, Math.ceil(retryAfter / 60))
      : RATE_LIMITED_DEFAULT_MINUTES;

  return `Terlalu banyak percobaan masuk. Coba lagi dalam ${minutes} menit.`;
}

/**
 * Form A-35 (P-18). Tidak ada pilihan peran, tautan daftar, atau lupa kata
 * sandi: akun admin hanya dibuat lewat seed (F-20). Pesan
 * `INVALID_CREDENTIALS` selalu generik (S-03).
 */
export function AdminLoginForm() {
  const router = useRouter();
  const mutation = useAdminLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequest>({
    resolver: zodResolver(LoginRequestSchema),
    mode: "onBlur",
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const account = await mutation.mutateAsync(values);

      router.replace(account.homePath || "/");
    } catch (error) {
      if (error instanceof ApiError && error.code === "INVALID_CREDENTIALS") {
        setFormError("Email atau kata sandi salah");

        return;
      }

      if (error instanceof ApiError && error.code === "RATE_LIMITED") {
        setFormError(rateLimitedAdminLoginMessage(error.retryAfter));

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
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex flex-col gap-[var(--space-4)]"
    >
      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      <TextField
        id="admin-login-email"
        label="Email"
        type="email"
        placeholder="admin@ruangtumbuh.id"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />

      <PasswordField
        label="Kata sandi"
        placeholder="Masukkan kata sandi"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />

      <Button
        type="submit"
        className="mt-[var(--space-2)] w-full"
        disabled={isSubmitting}
        aria-busy={isSubmitting}
      >
        {isSubmitting ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : null}
        Masuk
      </Button>
    </form>
  );
}
