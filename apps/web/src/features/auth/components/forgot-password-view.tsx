"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ForgotPasswordRequestSchema,
  type ForgotPasswordRequest,
} from "@ruang-tumbuh/shared";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
 *
 * Desain mengikuti:
 * - Desktop: `docs/design-stitch/mahasiswa/P-06_lupa-kata-sandi/desktop/index.html`
 * - Mobile: `docs/design-stitch/mahasiswa/P-06_lupa-kata-sandi/mobile-375/index.html`
 */
export function ForgotPasswordView() {
  const mutation = useForgotPassword();
  const [cooldown, setCooldown] = useCooldown();
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);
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
    setIsRateLimited(false);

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
        setIsRateLimited(true);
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
  const isSent = !!sentMessage;

  // Button text logic:
  // - Initial form (not sent, not rate limited): "Kirim tautan"
  // - Rate limited (429): "Kirim tautan dalam {countdown}"
  // - After success (sent): "Kirim ulang dalam {countdown}" (disabled) or "Kirim ulang tautan" (enabled)
  const submitButtonText = isRateLimited && cooldown > 0
    ? `Kirim tautan dalam ${formatCountdown(cooldown)}`
    : isSent && cooldown > 0
      ? `Kirim ulang dalam ${formatCountdown(cooldown)}`
      : isSent
        ? "Kirim ulang tautan"
        : "Kirim tautan";

  return (
    <section
      className="w-full max-w-[420px] bg-white rounded-2xl border border-border shadow-sm p-8 lg:rounded-[16px]"
      aria-labelledby="forgot-password-heading"
    >
      <h1
        id="forgot-password-heading"
        className="font-bold text-text text-[28px] leading-9 mb-6"
      >
        Lupa kata sandi
      </h1>

      {isSent ? (
        <div className="flex flex-col gap-4">
          <div
            className="bg-success-bg border border-success-border rounded-xl p-4 flex items-start gap-3"
            role="status"
          >
            <span className="material-symbols-outlined text-success-ink text-[20px] select-none shrink-0 mt-0.5">
              check_circle
            </span>
            <p className="font-body text-body text-success-ink font-medium leading-relaxed">
              {sentMessage}
            </p>
          </div>

          <Button
            className="w-full min-h-[44px] rounded-lg flex items-center justify-center transition-colors font-semibold text-sm"
            onClick={handleResend}
            disabled={resendDisabled}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? (
              <>
                <svg
                  aria-hidden="true"
                  className="size-4 animate-spin mr-2"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                  <path d="M12 2a10 10 0 0 1 10 10" strokeOpacity="1" />
                </svg>
                Memproses...
              </>
            ) : resendDisabled ? (
              <>
                <span className="bg-surface-variant text-text-muted cursor-not-allowed rounded-lg px-3 py-1.5">
                  {submitButtonText}
                </span>
              </>
            ) : (
              <>
                <span className="bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary rounded-lg px-3 py-1.5 shadow-sm">
                  {submitButtonText}
                </span>
              </>
            )}
          </Button>

          <Link
            href="/login"
            className="text-center text-body font-semibold text-primary-ink hover:underline"
          >
            Kembali ke halaman masuk
          </Link>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={onSubmit}
          className="flex flex-col gap-4"
        >
          {formError ? (
            <div
              className="bg-warning-bg border border-warning-border rounded-lg p-3 flex items-center gap-2.5"
              role="alert"
            >
              <span className="material-symbols-outlined text-warning-ink text-[20px] select-none">
                warning
              </span>
              <span className="font-body text-sm font-medium text-warning-ink leading-none">
                {formError}
              </span>
            </div>
          ) : null}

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
            className="w-full min-h-[44px] rounded-lg bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-semibold text-sm flex items-center justify-center transition-colors shadow-sm"
            disabled={resendDisabled}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <svg
                  aria-hidden="true"
                  className="size-4 animate-spin mr-2"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                  <path d="M12 2a10 10 0 0 1 10 10" strokeOpacity="1" />
                </svg>
                Memproses...
              </>
            ) : (
              submitButtonText
            )}
          </Button>
        </form>
      )}
    </section>
  );
}