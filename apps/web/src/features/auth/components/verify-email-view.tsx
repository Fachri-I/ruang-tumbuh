"use client";

import { EmailSchema, type TokenAccountType } from "@ruang-tumbuh/shared";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { loginPath } from "@/lib/auth/guards";
import { useResendVerification, useVerifyEmail } from "../hooks";
import { logout } from "../api";
import { formatCountdown, useCooldown } from "../use-cooldown";
import { TextField } from "./text-field";

type Phase =
  | { kind: "verifying" }
  | { kind: "check-email" }
  | { kind: "ready-to-verify"; token: string }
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
  "ready-to-verify": "Verifikasi email Anda",
  success: "Email terverifikasi",
  invalid: "Tautan tidak valid",
  "rate-limited": "Terlalu banyak permintaan",
  error: "Verifikasi gagal",
};

/**
 * P-05 (FRONTEND 9.4): enam keadaan UIUX — periksa email, siap verifikasi,
 * tautan baru terkirim, berhasil, tautan tidak valid atau kedaluwarsa, dan
 * terlalu banyak permintaan.
 *
 * Perubahan dari auto-verify ke manual verify (tombol "Verifikasi") untuk
 * mencegah pre-fetch email client mengonsumsi token one-time sebelum user klik.
 * Setelah verifikasi sukses, logout paksa agar user dapat session baru dengan
 * emailVerified=true.
 *
 * Komponen ini hanya merender isi kartu verifikasi (form content).
 * Shell split layout (panel biru + header mobile) disediakan `AuthSplitLayout`
 * lewat `app/(auth)/layout.tsx`.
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
    initialToken ? { kind: "ready-to-verify", token: initialToken } : { kind: "check-email" },
  );
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const [cooldown, setCooldown] = useCooldown();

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

  async function handleVerify() {
    if (phase.kind !== "ready-to-verify") return;

    const token = phase.token;
    setPhase({ kind: "verifying" });

    try {
      const result = await verify.mutateAsync({ token });
      // Set success state DULU agar UI render, baru logout + redirect
      setPhase({ kind: "success", accountType: result.accountType });
    } catch (error) {
      handleVerifyError(error);
    }
  }

  // Side effect: setelah success state ter-render, logout dan redirect
  useEffect(() => {
    if (phase.kind === "success") {
      const doLogoutAndRedirect = async () => {
        await logout();
        let target: string;
        // phase.accountType hanya tersedia saat kind === "success"
        const accountType = phase.accountType as TokenAccountType;
        if (accountType === "ORGANIZER") {
          if (sessionAccountType === "ORGANIZER") {
            target = "/organizer/verification";
          } else {
            target = loginPath("/organizer/verification");
          }
        } else {
          // STUDENT
          target = "/login";
        }
        router.push(target);
      };
      doLogoutAndRedirect();
    }
  }, [phase.kind, phase, sessionAccountType]);

  // Hapus token dari URL saat component mount (S-05)
  useEffect(() => {
    if (!initialToken) return;

    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [initialToken]);

  async function handleResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResendError(null);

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
  const isReadyToVerify = phase.kind === "ready-to-verify";
  // Form is only shown for check-email and invalid states (where user needs to input email)
  const showForm = phase.kind === "check-email" || phase.kind === "invalid";

  return (
    <>
      <div className="flex flex-col" aria-labelledby="verify-email-heading">
        {/* Desktop heading - hidden on mobile where AuthSplitLayout provides title in card */}
        <h1
          id="verify-email-heading"
          className="font-h2 text-h2 font-bold text-text tracking-tight mb-6 hidden lg:block"
        >
          {HEADINGS[phase.kind]}
        </h1>

        {/* Verifying spinner */}
        {phase.kind === "verifying" && (
          <p role="status" className="flex items-center justify-center gap-2 font-body text-body text-text-muted mb-4">
            <svg
              aria-hidden="true"
              className="w-5 h-5 animate-spin text-primary"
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
        )}

        {/* Ready to Verify State - Manual button to prevent pre-fetch consumption */}
        {isReadyToVerify && (
          <div className="flex flex-col gap-4">
            <div
              className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl p-4 flex items-start gap-3"
              role="status"
            >
              <svg
                className="w-5 h-5 flex-shrink-0 text-[#0369A1] mt-0.5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                viewBox="0 0 24 24"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-4" />
                <path d="M12 8h.01" />
              </svg>
              <p className="font-body text-[14px] text-[#0369A1] font-medium leading-relaxed">
                Kami telah mengirim tautan verifikasi ke <strong>{email || initialEmail}</strong>. Klik tombol di bawah untuk memverifikasi.
              </p>
            </div>

            <Button
              type="button"
              className="w-full min-h-[44px] rounded-lg font-semibold text-[14px] flex items-center justify-center transition-colors duration-200 bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white shadow-sm"
              onClick={handleVerify}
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
                  Memverifikasi...
                </>
              ) : (
                "Verifikasi Email"
              )}
            </Button>
          </div>
        )}

        {/* Success State - auto redirect after showing success message */}
        {isSuccess && (
          <div className="flex flex-col gap-4">
            {/* Success Alert - persis design-stitch: bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-4 */}
            <div
              className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-4 flex items-start gap-3"
              role="status"
            >
              <svg
                className="w-5 h-5 flex-shrink-0 text-[#047857] mt-0.5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                viewBox="0 0 24 24"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <p className="font-body text-[14px] text-[#047857] font-medium leading-relaxed">
                Email berhasil terverifikasi.
              </p>
            </div>

            {/* Redirecting indicator */}
            <p role="status" className="flex items-center justify-center gap-2 font-body text-body text-text-muted">
              <svg
                aria-hidden="true"
                className="w-5 h-5 animate-spin text-primary"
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
              Mengalihkan...
            </p>
          </div>
        )}

        {/* Check Email / Invalid / Rate Limited / Error States with Form */}
        {!isSuccess && !isReadyToVerify && phase.kind !== "verifying" && (
          <div className="flex flex-col gap-4">
            {/* Status Alert */}
            {phase.kind === "check-email" && (
              <div
                className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-xl p-4 flex items-start gap-3"
                role="status"
              >
                <svg
                  className="w-5 h-5 flex-shrink-0 text-[#0369A1] mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  viewBox="0 0 24 24"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                </svg>
                <p className="font-body text-[14px] text-[#0369A1] font-medium leading-relaxed">
                  Belum menerima email? Periksa folder spam.
                </p>
              </div>
            )}

            {phase.kind === "invalid" && (
              <div
                className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 flex items-start gap-3"
                role="alert"
              >
                <svg
                  className="w-5 h-5 flex-shrink-0 text-[#B91C1C] mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  viewBox="0 0 24 24"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <p className="font-body text-[14px] text-[#B91C1C] font-medium leading-relaxed">
                  Tautan tidak valid atau sudah kedaluwarsa.
                </p>
              </div>
            )}

            {phase.kind === "rate-limited" && (
              <div
                className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 flex items-start gap-3"
                role="alert"
              >
                <svg
                  className="w-5 h-5 flex-shrink-0 text-[#B45309] mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  viewBox="0 0 24 24"
                >
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <p className="font-body text-[14px] text-[#B45309] font-medium leading-relaxed">
                  Terlalu banyak permintaan. Coba lagi nanti.
                </p>
              </div>
            )}

            {phase.kind === "error" && (
              <div
                className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 flex items-start gap-3"
                role="alert"
              >
                <svg
                  className="w-5 h-5 flex-shrink-0 text-[#B91C1C] mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  viewBox="0 0 24 24"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <p className="font-body text-[14px] text-[#B91C1C] font-medium leading-relaxed">
                  {phase.message}
                </p>
              </div>
            )}

            {/* Form: Email Input + Resend Button */}
            {showForm && (
              <form noValidate onSubmit={handleResend} className="flex flex-col gap-4">
                {showEmailInput && (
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
                    }}
                  />
                )}

                {resendError && (
                  <div
                    className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 flex items-start gap-3"
                    role="alert"
                  >
                    <svg
                      className="w-5 h-5 flex-shrink-0 text-[#B91C1C] mt-0.5"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      viewBox="0 0 24 24"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <span className="font-body text-[14px] text-[#B91C1C] font-medium leading-relaxed">
                      {resendError}
                    </span>
                  </div>
                )}

                <Button
                  type="submit"
                  id="resend-btn"
                  className={`w-full min-h-[44px] rounded-lg font-semibold text-[14px] flex items-center justify-center transition-colors duration-200 ${
                    resendDisabled
                      ? "bg-[#E2E8F0] text-[#64748B] cursor-not-allowed select-none"
                      : "bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white shadow-sm"
                  }`}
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
                  ) : (
                    resendLabel
                  )}
                </Button>
              </form>
            )}

            {/* Ghost link */}
            <Link
              href="/login"
              className="text-center text-sm font-semibold text-[#1D4ED8] hover:underline block"
            >
              Ke halaman masuk
            </Link>
          </div>
        )}
      </div>
    </>
  );
}