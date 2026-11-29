"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ForgotPasswordRequestSchema,
  type ForgotPasswordRequest,
} from "@ruang-tumbuh/shared";
import { TriangleAlert } from "lucide-react";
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
 *
 * Desktop: Konten form langsung di panel kanan AuthSplitLayout (bg-canvas, max-w-[420px])
 * Mobile: single column dengan fixed header, field inline tanpa card wrapper,
 * tombol h-11 rounded-xl bg-primary-container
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

  // Button text logic per design-stitch:
  // - Initial: "Kirim tautan"
  // - Rate limited (429): "Kirim tautan dalam {countdown}" (disabled)
  // - After success, cooldown: "Kirim ulang dalam {countdown}" (disabled)
  // - After success, cooldown done: "Kirim ulang" (enabled)
  const submitButtonText = isRateLimited && cooldown > 0
    ? `Kirim tautan dalam ${formatCountdown(cooldown)}`
    : isSent && cooldown > 0
      ? `Kirim ulang dalam ${formatCountdown(cooldown)}`
      : isSent
        ? "Kirim ulang"
        : "Kirim tautan";

  return (
    <>
      <div className="flex flex-col" aria-labelledby="forgot-password-heading">
        {/* Desktop heading - hidden on mobile where AuthSplitLayout provides title in card */}
        <h1
          id="forgot-password-heading"
          className="font-h2 text-h2 font-bold text-text tracking-tight mb-6 hidden lg:block"
        >
          Lupa kata sandi
        </h1>

        {isSent ? (
          <div className="flex flex-col gap-4">
            {/* Success Alert - persis design-stitch: bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-4 */}
            <div
              className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-4 flex items-start gap-3"
              role="status"
            >
              <svg className="w-5 h-5 flex-shrink-0 text-[#047857] mt-0.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} viewBox="0 0 24 24">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <p className="font-body text-[14px] text-[#047857] font-medium leading-relaxed">
                {sentMessage}
              </p>
            </div>

            {/* Resend Button */}
            <Button
              className={`
                w-full min-h-[44px] rounded-lg font-semibold text-[14px] flex items-center justify-center transition-colors duration-200
                ${resendDisabled
                  ? "bg-[#E2E8F0] text-[#64748B] cursor-not-allowed select-none"
                  : "bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white shadow-sm"
                }
              `}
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
              ) : (
                submitButtonText
              )}
            </Button>

            <Link
              href="/login"
              className="text-center text-sm font-semibold text-[#1D4ED8] hover:underline block"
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
                className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3 flex items-center gap-2.5"
                role="alert"
              >
                <TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-[#B45309]" />
                <span className="font-body text-sm font-medium text-[#B45309] leading-none">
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
              className="w-full min-h-[44px] rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold text-[14px] flex items-center justify-center transition-colors shadow-sm"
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
      </div>
    </>
  );
}
