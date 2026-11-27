"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { useResendVerification } from "../hooks";
import { formatCountdown, useCooldown } from "../use-cooldown";

type Feedback =
  | { kind: "sent"; message: string }
  | { kind: "rate-limited"; message: string }
  | { kind: "error"; message: string }
  | null;

export interface EmailVerificationBannerProps {
  email: string;
}

/**
 * FRONTEND 9.3: banner untuk halaman terproteksi saat `emailVerified` masih
 * false. Kirim ulang memakai A-04; hitung mundur mengikuti `Retry-After` pada
 * `429` dan 60 detik setelah berhasil.
 */
export function EmailVerificationBanner({
  email,
}: EmailVerificationBannerProps) {
  const resend = useResendVerification();
  const [cooldown, setCooldown] = useCooldown();
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function handleResend() {
    setFeedback(null);

    try {
      await resend.mutateAsync({ email });
      setCooldown(60);
      setFeedback({
        kind: "sent",
        message: "Tautan baru dikirim. Periksa kotak masuk Anda.",
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setCooldown(error.retryAfter ?? 60);
        setFeedback({
          kind: "rate-limited",
          message: "Terlalu banyak permintaan. Coba lagi nanti.",
        });

        return;
      }

      setFeedback({
        kind: "error",
        message:
          error instanceof ApiError
            ? error.message
            : "Terjadi kesalahan. Coba lagi.",
      });
    }
  }

  const disabled = cooldown > 0 || resend.isPending;

  return (
    <div className="flex flex-col gap-[var(--space-2)]">
      <Alert
        tone="warning"
        title="Verifikasi email Anda dulu"
        action={
          <Button
            size="sm"
            onClick={handleResend}
            disabled={disabled}
            aria-busy={resend.isPending}
          >
            {resend.isPending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : null}
            {cooldown > 0
              ? `Kirim ulang dalam ${formatCountdown(cooldown)}`
              : "Kirim ulang"}
          </Button>
        }
      >
        Tautan verifikasi dikirim ke{" "}
        <span className="font-semibold text-text">{email}</span>. Periksa kotak
        masuk atau spam Anda.
      </Alert>

      {feedback ? (
        <p
          role={feedback.kind === "sent" ? "status" : "alert"}
          className={
            feedback.kind === "sent"
              ? "text-small font-medium text-success-ink"
              : feedback.kind === "rate-limited"
                ? "text-small font-medium text-warning-ink"
                : "text-small font-medium text-danger-ink"
          }
        >
          {feedback.message}
        </p>
      ) : null}
    </div>
  );
}
