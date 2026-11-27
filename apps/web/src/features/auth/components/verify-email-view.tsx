"use client";

import { EmailSchema, type TokenAccountType } from "@ruang-tumbuh/shared";
import { ArrowLeft, LoaderCircle, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/feedback/alert";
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

  return (
    <section className="flex w-full flex-col gap-[var(--space-6)] rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-8)] shadow-sm">
      <div className="flex flex-col gap-[var(--space-3)]">
        <h1 className="text-h2 font-bold tracking-tight text-text">
          {HEADINGS[phase.kind]}
        </h1>

        {phase.kind === "check-email" ? (
          <p className="text-body text-text-muted">
            Kami telah mengirimkan tautan verifikasi ke{" "}
            <span className="font-semibold text-text">
              {email || "alamat email Anda"}
            </span>
            . Silakan periksa kotak masuk atau spam Anda.
          </p>
        ) : null}

        {phase.kind === "verifying" ? (
          <p
            role="status"
            className="flex items-center gap-[var(--space-2)] text-body text-text-muted"
          >
            <LoaderCircle
              aria-hidden="true"
              className="size-4 animate-spin text-primary"
            />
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

      {phase.kind === "success" ? (
        <Alert tone="success">Email terverifikasi.</Alert>
      ) : null}

      {sent ? <Alert tone="success">Tautan baru terkirim.</Alert> : null}

      {phase.kind === "invalid" ? (
        <Alert tone="danger">Tautan tidak valid atau sudah kedaluwarsa.</Alert>
      ) : null}

      {phase.kind === "rate-limited" ? (
        <Alert tone="warning">
          Terlalu banyak permintaan. Coba lagi nanti.
        </Alert>
      ) : null}

      {phase.kind === "error" ? (
        <Alert tone="danger">{phase.message}</Alert>
      ) : null}

      {resendError ? <Alert tone="danger">{resendError}</Alert> : null}

      {phase.kind === "success" ? (
        <Button
          className="w-full"
          onClick={() => router.push(successTarget(phase.accountType))}
        >
          {phase.accountType === "ORGANIZER" &&
          sessionAccountType === "ORGANIZER"
            ? "Lanjut unggah dokumen"
            : "Masuk"}
        </Button>
      ) : null}

      {phase.kind === "error" && initialToken ? (
        <Button
          className="w-full"
          onClick={retryVerification}
          disabled={verify.isPending}
          aria-busy={verify.isPending}
        >
          {verify.isPending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          Coba lagi
        </Button>
      ) : null}

      {phase.kind === "check-email" ||
      phase.kind === "invalid" ||
      phase.kind === "rate-limited" ? (
        <form
          noValidate
          onSubmit={handleResend}
          className="flex flex-col gap-[var(--space-4)]"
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
            className="w-full"
            disabled={resendDisabled}
            aria-busy={resend.isPending}
          >
            {resend.isPending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : null}
            {resendLabel}
          </Button>
        </form>
      ) : null}

      {phase.kind === "check-email" ? (
        <p className="flex items-center justify-center gap-[var(--space-1)] text-small text-text-muted">
          <MailCheck aria-hidden="true" className="size-4" />
          Tautan berlaku 24 jam.
        </p>
      ) : null}

      {phase.kind !== "success" ? (
        <Link
          href="/login"
          className="flex items-center justify-center gap-[var(--space-1)] text-body font-semibold text-primary-ink underline-offset-2 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Ke halaman masuk
        </Link>
      ) : null}
    </section>
  );
}
