"use client";

import { EmailSchema, type TokenAccountType } from "@ruang-tumbuh/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { loginPath } from "@/lib/auth/guards";
import { useResendVerification, useVerifyEmail } from "../hooks";
import { formatCountdown, useCooldown } from "../use-cooldown";
import { TextField } from "./text-field";

type Phase =
  | { kind: "verifying" }
  | { kind: "check-email" }
  | { kind: "success"; accountType: TokenAccountType }
  | { kind: "invalid" }
  | { kind: "rate-limited" }
  | { kind: "error"; message: string };

export interface VerifyEmailViewProps {
  /** Token dari `?token=`; dibuang dari URL setelah dibaca (S-05). */
  initialToken: string | null;
  /** Email dari `?email=` agar P-05 dapat menampilkan tujuan pengiriman. */
  initialEmail: string;
  /** Jenis akun sesi aktif; penyelenggara yang sudah login langsung ke P-11. */
  sessionAccountType: TokenAccountType | null;
}

const HEADINGS: Record<Phase["kind"], string> = {
  verifying: "Memverifikasi email",
  "check-email": "Verifikasi email Anda dulu",
  success: "Email terverifikasi",
  invalid: "Tautan tidak valid",
  "rate-limited": "Terlalu banyak permintaan",
  error: "Verifikasi gagal",
};

/**
 * P-05 (FRONTEND 9.4): lima keadaan UIUX — periksa email, tautan baru
 * terkirim, berhasil, tautan tidak valid atau kedaluwarsa, dan terlalu banyak
 * permintaan. A-03 dipanggil sekali saat token tersedia; token langsung
 * dihapus dari URL dengan `history.replaceState` (S-05).
 *
 * Desain mengikuti:
 * - Desktop: `docs/design-stitch/mahasiswa/P-05_verifikasi-email/desktop/index.html`
 * - Mobile: `docs/design-stitch/mahasiswa/P-05_verifikasi-email/mobile-375/index.html`
 */
export function VerifyEmailView({
  initialToken,
  initialEmail,
  sessionAccountType,
}: VerifyEmailViewProps) {
  const router = useRouter();
  const verify = useVerifyEmail();
  const resend = useResendVerification();
  const [phase, setPhase] = useState<Phase>(
    initialToken ? { kind: "verifying" } : { kind: "check-email" },
  );
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useCooldown();
  const started = useRef(false);

  function handleVerifyError(error: unknown) {
    if (
      error instanceof ApiError &&
      error.code === "TOKEN_INVALID_OR_EXPIRED"
    ) {
      setPhase({ kind: "invalid" });
      return;
    }

    if (error instanceof ApiError && error.status === 429) {
      setCooldown(error.retryAfter ?? 60);
      setPhase({ kind: "rate-limited" });
      return;
    }

    setPhase({
      kind: "error",
      message:
        error instanceof ApiError
          ? error.message
          : "Terjadi kesalahan. Coba lagi.",
    });
  }

  useEffect(() => {
    if (!initialToken || started.current) return;

    started.current = true;

    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );

    verify
      .mutateAsync({ token: initialToken })
      .then((result) => {
        setPhase({ kind: "success", accountType: result.accountType });
      })
      .catch(handleVerifyError);
  }, [initialToken]);

  async function retryVerification() {
    if (!initialToken) return;

    setPhase({ kind: "verifying" });

    try {
      const result = await verify.mutateAsync({ token: initialToken });
      setPhase({ kind: "success", accountType: result.accountType });
    } catch (error) {
      handleVerifyError(error);
    }
  }

  async function handleResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResendError(null);
    setSent(false);

    const parsed = EmailSchema.safeParse(email);
    if (!parsed.success) {
      setEmailError(
        parsed.error.issues[0]?.message ?? "Format email tidak valid",
      );
      return;
    }

    setEmailError(null);

    try {
      await resend.mutateAsync({ email: parsed.data });
      setEmail(parsed.data);
      setCooldown(60);
      setSent(true);
      setPhase({ kind: "check-email" });
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setCooldown(error.retryAfter ?? 60);
        setPhase({ kind: "rate-limited" });
        return;
      }

      setResendError(
        error instanceof ApiError
          ? error.message
          : "Terjadi kesalahan. Coba lagi.",
      );
    }
  }

  function successTarget(accountType: TokenAccountType): string {
    if (accountType === "ORGANIZER") {
      return sessionAccountType === "ORGANIZER"
        ? "/organizer/verification"
        : loginPath("/organizer/verification");
    }
    return "/login";
  }

  const showEmailInput =
    !email || phase.kind === "invalid" || phase.kind === "rate-limited";
  const resendDisabled = cooldown > 0 || resend.isPending;
  const resendLabel =
    cooldown > 0
      ? `Kirim ulang dalam ${formatCountdown(cooldown)}`
      : phase.kind === "invalid"
        ? "Kirim tautan baru"
        : "Kirim ulang";

  const isSuccess = phase.kind === "success";
  const isError = phase.kind === "error" || phase.kind === "invalid";
  const isRateLimited = phase.kind === "rate-limited";
  const isCheckingEmail = phase.kind === "check-email" || phase.kind === "verifying";

  return (
    <section
      className="w-full max-w-[420px] bg-white rounded-2xl p-8 shadow-sm flex flex-col gap-6 lg:rounded-[16px]"
      aria-labelledby="verify-email-heading"
    >
      <div className="flex flex-col gap-3">
        <h1
          id="verify-email-heading"
          className="font-bold tracking-tight text-text text-[28px] leading-[36px]"
        >
          {HEADINGS[phase.kind]}
        </h1>

        {isCheckingEmail ? (
          <p className="text-body text-text-muted leading-5">
            Kami telah mengirimkan tautan verifikasi ke{" "}
            <span className="font-semibold text-text">
              {email || "alamat email Anda"}
            </span>
            . Silakan periksa kotak masuk atau spam Anda.
          </p>
        ) : null}

        {phase.kind === "verifying" ? (
          <p role="status" className="flex items-center gap-2 text-body text-text-muted">
            <svg
              aria-hidden="true"
              className="size-4 animate-spin text-primary"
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
            Memverifikasi tautan Anda...
          </p>
        ) : null}

        {phase.kind === "success" ? (
          <p className="text-body text-text-muted">
            {phase.accountType === "ORGANIZER"
              ? "Email berhasil diverifikasi. Lanjutkan unggah dokumen organisasi Anda."
              : "Email berhasil diverifikasi. Masuk untuk mulai memakai Ruang Tumbuh."}
          </p>
        ) : null}

        {phase.kind === "invalid" ? (
          <p className="text-body text-text-muted">
            Tautan verifikasi tidak valid atau sudah kedaluwarsa. Minta tautan
            baru dengan memasukkan email akun Anda.
          </p>
        ) : null}

        {phase.kind === "rate-limited" ? (
          <p className="text-body text-text-muted">
            Terlalu banyak permintaan dalam waktu singkat. Tunggu hitung mundur
            selesai sebelum mencoba lagi.
          </p>
        ) : null}
      </div>

      {isSuccess ? (
        <div
          className="bg-success-bg border border-success-border rounded-lg p-3 flex items-center gap-2.5"
          role="status"
        >
          <span className="material-symbols-outlined text-success-ink text-[20px] select-none">
            check_circle
          </span>
          <span className="font-body text-sm font-medium text-success-ink leading-none">
            Email terverifikasi.
          </span>
        </div>
      ) : sent ? (
        <div
          className="bg-success-bg border border-success-border rounded-lg p-3 flex items-center gap-2.5"
          role="status"
        >
          <span className="material-symbols-outlined text-success-ink text-[20px] select-none">
            check_circle
          </span>
          <span className="font-body text-sm font-medium text-success-ink leading-none">
            Tautan baru terkirim.
          </span>
        </div>
      ) : null}

      {isError ? (
        <div
          className="bg-danger-bg border border-danger-border rounded-lg p-3 flex items-center gap-2.5"
          role="alert"
        >
          <span className="material-symbols-outlined text-danger text-[20px] select-none">
            error
          </span>
          <span className="font-body text-sm font-medium text-danger leading-none">
            {phase.kind === "invalid"
              ? "Tautan tidak valid atau sudah kedaluwarsa."
              : phase.message}
          </span>
        </div>
      ) : null}

      {isRateLimited ? (
        <div
          className="bg-warning-bg border border-warning-border rounded-lg p-3 flex items-center gap-2.5"
          role="alert"
        >
          <span className="material-symbols-outlined text-warning-ink text-[20px] select-none">
            warning
          </span>
          <span className="font-body text-sm font-medium text-warning-ink leading-none">
            Terlalu banyak permintaan. Coba lagi nanti.
          </span>
        </div>
      ) : null}

      {resendError ? (
        <div
          className="bg-danger-bg border border-danger-border rounded-lg p-3 flex items-center gap-2.5"
          role="alert"
        >
          <span className="material-symbols-outlined text-danger text-[20px] select-none">
            error
          </span>
          <span className="font-body text-sm font-medium text-danger leading-none">
            {resendError}
          </span>
        </div>
      ) : null}

      {isSuccess ? (
        <Button
          className="w-full min-h-[44px] rounded-xl bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-semibold text-sm flex items-center justify-center transition-colors shadow-sm"
          onClick={() => router.push(successTarget(phase.accountType))}
        >
          {phase.accountType === "ORGANIZER" && sessionAccountType === "ORGANIZER"
            ? "Lanjut unggah dokumen"
            : "Masuk"}
        </Button>
      ) : phase.kind === "error" && initialToken ? (
        <Button
          className="w-full min-h-[44px] rounded-xl bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-semibold text-sm flex items-center justify-center transition-colors shadow-sm"
          onClick={retryVerification}
          disabled={verify.isPending}
          aria-busy={verify.isPending}
        >
          {verify.isPending ? (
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
            "Coba lagi"
          )}
        </Button>
      ) : null}

      {(isCheckingEmail || isError || isRateLimited) ? (
        <form
          noValidate
          onSubmit={handleResend}
          className="flex flex-col gap-4"
        >
          {showEmailInput ? (
            <TextField
              id="verify-email-address"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="nama@email.com"
              value={email}
              error={emailError ?? undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailError(null);
                setSent(false);
              }}
            />
          ) : null}

          <Button
            type="submit"
            className="w-full min-h-[44px] flex items-center justify-center transition-colors font-semibold text-sm rounded-lg"
            disabled={resendDisabled}
            aria-busy={resend.isPending}
          >
            {resend.isPending ? (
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
                  {resendLabel}
                </span>
              </>
            ) : (
              <>
                <span className="bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary rounded-lg px-3 py-1.5 shadow-sm">
                  {resendLabel}
                </span>
              </>
            )}
          </Button>
        </form>
      ) : null}

      {phase.kind === "check-email" ? (
        <p className="flex items-center justify-center gap-1.5 text-sm text-text-muted">
          <span className="material-symbols-outlined text-[16px]">schedule</span>
          Tautan berlaku 24 jam.
        </p>
      ) : null}

      {!isSuccess ? (
        <Link
          href="/login"
          className="flex items-center justify-center gap-1.5 text-body font-semibold text-primary-ink hover:underline"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          Ke halaman masuk
        </Link>
      ) : null}
    </section>
  );
}