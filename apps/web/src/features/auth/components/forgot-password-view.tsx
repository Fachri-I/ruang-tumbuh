"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ForgotPasswordRequestSchema,
  type ForgotPasswordRequest,
} from "@ruang-tumbuh/shared";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { applyServerErrors } from "@/lib/forms/apply-server-errors";
import { useForgotPassword } from "../hooks";
import { formatCountdown, useCooldown } from "../use-cooldown";
import { TextField } from "./text-field";

/** Jeda kirim ulang setelah sukses, konsisten dengan A-04 (T-18). */
const RESEND_COOLDOWN_SECONDS = 60;

/**
 * P-06 (F-05): satu input email. Respons A-08 selalu sama untuk email
 * terdaftar dan tidak terdaftar (S-04), sehingga layar sukses tidak
 * menyimpulkan apa pun tentang keberadaan akun. Setelah sukses tombol kirim
 * ulang memakai hitung mundur; `429` memakai `Retry-After`.
 */
export function ForgotPasswordView() {
  const mutation = useForgotPassword();
  const [cooldown, setCooldown] = useCooldown();
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordRequest>({
    resolver: zodResolver(ForgotPasswordRequestSchema),
    mode: "onBlur",
    defaultValues: { email: "" },
  });

  async function send(email: string) {
    setFormError(null);

    try {
      const result = await mutation.mutateAsync({ email });
      setSentEmail(email);
      setSentMessage(result.message);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setCooldown(error.retryAfter ?? RESEND_COOLDOWN_SECONDS);
        setFormError(
          "Terlalu banyak permintaan. Coba lagi setelah hitung mundur selesai.",
        );

        return;
      }

      applyServerErrors(error, setError, setFormError);
    }
  }

  const onSubmit = handleSubmit((values) => send(values.email));

  async function handleResend() {
    await send(sentEmail || getValues("email"));
  }

  const resendDisabled = cooldown > 0 || mutation.isPending;

  return (
    <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-8)] shadow-sm">
      <h1 className="mb-[var(--space-6)] text-h2 font-bold tracking-tight text-text">
        Lupa kata sandi
      </h1>

      {sentMessage ? (
        <div className="flex flex-col gap-[var(--space-4)]">
          <Alert tone="success">{sentMessage}</Alert>

          <Button
            className="w-full"
            onClick={handleResend}
            disabled={resendDisabled}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : null}
            {cooldown > 0
              ? `Kirim ulang dalam ${formatCountdown(cooldown)}`
              : "Kirim ulang tautan"}
          </Button>

          <Link
            href="/login"
            className="text-center text-body font-semibold text-primary-ink underline-offset-2 hover:underline"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={onSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          {formError ? <Alert tone="warning">{formError}</Alert> : null}

          <TextField
            id="forgot-password-email"
            label="Email"
            type="email"
            placeholder="nama@email.com"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />

          <Button
            type="submit"
            className="w-full"
            disabled={resendDisabled}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : null}
            {cooldown > 0
              ? `Kirim tautan dalam ${formatCountdown(cooldown)}`
              : "Kirim tautan"}
          </Button>
        </form>
      )}
    </section>
  );
}
