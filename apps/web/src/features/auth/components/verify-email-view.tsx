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
 *
 * Layout split seperti Login (P-04): panel kiri brand, panel kanan card verifikasi.
 * Panel kiri: solid primary bg-[#2563EB], dekorasi glow, logo, headline, copyright.
 * Panel kanan: card putih max-w-[420px], rounded-2xl, p-8, shadow-sm.
 *
 * Mobile: single column dengan fixed header, card verifikasi tanpa border,
 * dan variant frames dengan bg-surface-container-lowest shadow-sm.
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
    <main className="relative min-h-[100dvh] flex">
      {/* LEFT PANEL - Solid primary blue with brand (hidden on mobile < 900px) */ }
      <aside className="hidden lg:block relative w-1/2 min-h-[100dvh] overflow-hidden bg-[#2563EB] flex-col justify-between p-12 lg:p-16 text-white select-none">
        {/* Decorative Ambient Glow Circles */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none" aria-hidden="true" />
        <div className="absolute -bottom-32 -right-32 w-[32rem] h-[32rem] rounded-full bg-blue-400/20 blur-3xl pointer-events-none" aria-hidden="true" />

        {/* Top Logo / Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center shadow-sm">
            <span className="font-display font-extrabold text-[#2563EB] text-lg leading-none">R</span>
          </div>
          <span className="font-display font-bold text-white text-xl tracking-tight">Ruang Tumbuh</span>
        </div>

        {/* Mid: Hero Headline Display */}
        <div className="relative z-10 my-auto py-12 max-w-lg">
          <h1 className="font-display text-white text-[36px] leading-[44px] font-extrabold tracking-[-0.02em]">
            Tumbuh bersama kegiatan kampus
          </h1>
        </div>

        {/* Bottom: Copyright / Legal */}
        <div className="relative z-10">
          <p className="font-body text-white/80 text-sm">
            © Ruang Tumbuh. Platform kegiatan kampus terpadu.
          </p>
        </div>
      </aside>

      {/* RIGHT PANEL - Verification Card (desktop) */}
      <section className="hidden lg:flex flex-1 bg-[#F8FAFC] flex flex-col justify-center items-center p-6 md:p-12 lg:p-16 relative min-h-[100dvh]">
        {/* Mobile Brand Header (Visible only on small viewports) */}
        <div className="lg:hidden flex items-center gap-2.5 mb-8 self-center">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shadow-sm">
            <span className="font-display font-extrabold text-white text-lg leading-none">R</span>
          </div>
          <span className="font-display font-bold text-[#0F172A] text-xl tracking-tight">Ruang Tumbuh</span>
        </div>

        {/* Main Verification Card */}
        <div className="w-full max-w-[420px] bg-white rounded-2xl p-8 shadow-sm flex flex-col gap-6">
          {/* 1. Heading & Copy */}
          <div className="flex flex-col gap-3">
            <h1 id="verify-email-heading" className="font-bold tracking-tight text-[#0F172A] text-[28px] leading-[36px]">
              {HEADINGS[phase.kind]}
            </h1>

            {isCheckingEmail ? (
              <p className="font-body text-sm leading-5 text-[#475569]">
                Kami telah mengirimkan tautan verifikasi ke{" "}
                <span className="font-semibold text-[#0F172A]">
                  {email || "alamat email Anda"}
                </span>
                . Silakan periksa kotak masuk atau spam Anda.
              </p>
            ) : null}

            {phase.kind === "verifying" ? (
              <p role="status" className="flex items-center gap-2 font-body text-sm text-[#475569]">
                <svg
                  aria-hidden="true"
                  className="size-4 animate-spin text-[#2563EB]"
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
              <p className="font-body text-sm text-[#475569]">
                {phase.accountType === "ORGANIZER"
                  ? "Email berhasil diverifikasi. Lanjutkan unggah dokumen organisasi Anda."
                  : "Email berhasil diverifikasi. Masuk untuk mulai memakai Ruang Tumbuh."}
              </p>
            ) : null}

            {phase.kind === "invalid" ? (
              <p className="font-body text-sm text-[#475569]">
                Tautan verifikasi tidak valid atau sudah kedaluwarsa. Minta tautan
                baru dengan memasukkan email akun Anda.
              </p>
            ) : null}

            {phase.kind === "rate-limited" ? (
              <p className="font-body text-sm text-[#475569]">
                Terlalu banyak permintaan dalam waktu singkat. Tunggu hitung mundur
                selesai sebelum mencoba lagi.
              </p>
            ) : null}

            {phase.kind === "error" ? (
              <p className="font-body text-sm text-[#475569]">
                {phase.message}
              </p>
            ) : null}
          </div>

          {/* 2. Success Alert - Tautan baru terkirim */}
          {sent && !isSuccess && !isError && !isRateLimited && (
            <div className="bg-[#ECFDF5] rounded-lg p-3 flex items-center gap-2.5" role="status">
              <span className="material-symbols-outlined text-[#047857] text-[20px] select-none">
                check_circle
              </span>
              <span className="font-body text-sm font-medium text-[#047857] leading-none">
                Tautan baru terkirim.
              </span>
            </div>
          )}

          {/* 2b. Success Alert - Email terverifikasi */}
          {isSuccess && (
            <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg p-3 flex items-center gap-2.5" role="status">
              <span className="material-symbols-outlined text-[#047857] text-[20px] select-none">
                check_circle
              </span>
              <span className="font-body text-sm font-medium text-[#047857] leading-none">
                Email terverifikasi.
              </span>
            </div>
          )}

          {/* 2c. Error Alert - Tautan tidak valid */}
          {phase.kind === "invalid" && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 flex items-center gap-2.5" role="alert">
              <span className="material-symbols-outlined text-[#B91C1C] text-[20px] select-none">
                error
              </span>
              <span className="font-body text-sm font-medium text-[#B91C1C] leading-none">
                Tautan tidak valid atau sudah kedaluwarsa.
              </span>
            </div>
          )}

          {/* 2d. Rate Limited Alert */}
          {isRateLimited && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3 flex items-center gap-2.5" role="alert">
              <span className="material-symbols-outlined text-[#B45309] text-[20px] select-none">
                warning
              </span>
              <span className="font-body text-sm font-medium text-[#B45309] leading-none">
                Terlalu banyak permintaan. Coba lagi nanti.
              </span>
            </div>
          )}

          {/* 2e. Resend Error Alert */}
          {resendError && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3 flex items-center gap-2.5" role="alert">
              <span className="material-symbols-outlined text-[#B91C1C] text-[20px] select-none">
                error
              </span>
              <span className="font-body text-sm font-medium text-[#B91C1C] leading-none">
                {resendError}
              </span>
            </div>
          )}

          {/* 3. Primary Button & Countdown */}
          {isSuccess ? (
            <Button
              className="w-full min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold text-sm flex items-center justify-center transition-colors shadow-sm"
              onClick={() => router.push(successTarget(phase.accountType))}
            >
              {phase.accountType === "ORGANIZER" && sessionAccountType === "ORGANIZER"
                ? "Lanjut unggah dokumen"
                : "Masuk"}
            </Button>
          ) : phase.kind === "error" && initialToken ? (
            <Button
              className="w-full min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white font-semibold text-sm flex items-center justify-center transition-colors shadow-sm"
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

          {/* 4. Form: Email Input + Resend Button */}
          {(isCheckingEmail || isError || isRateLimited) ? (
            <form noValidate onSubmit={handleResend} className="flex flex-col gap-4">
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
                id="resend-btn"
                className={`
                  w-full min-h-[44px] rounded-lg font-semibold text-sm flex items-center justify-center transition-colors duration-200
                  ${resendDisabled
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
                  <>
                    {resendDisabled ? (
                      <span id="resend-text" className="flex items-center gap-1">
                        Kirim ulang dalam <span id="countdown-timer" className="">{formatCountdown(cooldown)}</span>
                      </span>
                    ) : (
                      resendLabel
                    )}
                  </>
                )}
              </Button>
            </form>
          ) : null}

          {/* 5. Ghost link */}
          {!isSuccess ? (
            <div className="pt-2">
              <Link
                href="/login"
                className="font-body text-sm font-semibold text-[#1D4ED8] hover:underline text-center block"
              >
                Ke halaman masuk
              </Link>
            </div>
          ) : null}

          {/* Footer for small screens */}
          <div className="lg:hidden mt-8 text-center">
            <p className="font-body text-xs text-[#64748B]">
              © Ruang Tumbuh. Platform kegiatan kampus terpadu.
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================
         MOBILE LAYOUT - single column, fixed header, no split panel
         ============================================================ */}
      <section className="lg:hidden flex-1 flex flex-col w-full px-gutter pt-16 pb-space-2xl bg-canvas min-h-[100dvh]">
        {/* Fixed header */}
        <header className="fixed top-0 w-full max-w-[375px] z-50 bg-canvas/80 backdrop-blur-xl pt-safe">
          <div className="h-16 px-gutter flex items-center justify-between">
            <div className="flex items-center gap-space-sm">
              <button
                aria-label="Kembali"
                className="w-11 h-11 -ml-space-xs flex items-center justify-center text-text hover:text-primary transition-colors"
                onClick={() => window.history.back()}
                type="button"
              >
                <span className="material-symbols-outlined text-[22px]">arrow_back</span>
              </button>
              <div className="flex items-center gap-space-sm">
                <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
                  <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
                </div>
                <span className="font-h4 text-h4 font-bold text-text tracking-tight">Ruang Tumbuh</span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col w-full">
          <div className="flex flex-col w-full pt-space-md pb-space-xl">
            {/* Logo row */}
            <div className="flex items-center gap-space-sm mb-space-xl">
              <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shadow-sm">
                <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
              </div>
              <span className="font-h4 text-h4 font-bold text-text tracking-tight">Ruang Tumbuh</span>
            </div>

            {/* Heading */}
            <div className="flex flex-col gap-space-sm mb-space-lg">
              <h1 className="font-h2 text-h2 text-text font-bold tracking-tight">
                {HEADINGS[phase.kind]}
              </h1>

              {isCheckingEmail ? (
                <p className="font-body text-body text-text-muted">
                  Kami telah mengirimkan tautan verifikasi ke{" "}
                  <span className="font-h4 text-body text-text font-semibold">
                    {email || "alamat email Anda"}
                  </span>
                  . Silakan periksa kotak masuk atau spam Anda.
                </p>
              ) : null}

              {phase.kind === "verifying" ? (
                <p role="status" className="flex items-center gap-space-sm font-body text-body text-[#475569]">
                  <svg
                    aria-hidden="true"
                    className="size-4 animate-spin text-[#2563EB]"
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
                <p className="font-body text-body text-[#475569]">
                  {phase.accountType === "ORGANIZER"
                    ? "Email berhasil diverifikasi. Lanjutkan unggah dokumen organisasi Anda."
                    : "Email berhasil diverifikasi. Masuk untuk mulai memakai Ruang Tumbuh."}
                </p>
              ) : null}

              {phase.kind === "invalid" ? (
                <p className="font-body text-body text-[#475569]">
                  Tautan verifikasi tidak valid atau sudah kedaluwarsa. Minta tautan
                  baru dengan memasukkan email akun Anda.
                </p>
              ) : null}

              {phase.kind === "rate-limited" ? (
                <p className="font-body text-body text-[#475569]">
                  Terlalu banyak permintaan dalam waktu singkat. Tunggu hitung mundur
                  selesai sebelum mencoba lagi.
                </p>
              ) : null}

              {phase.kind === "error" ? (
                <p className="font-body text-body text-[#475569]">
                  {phase.message}
                </p>
              ) : null}
            </div>

            {/* Success Alert - Tautan baru terkirim */}
            {sent && !isSuccess && !isError && !isRateLimited && (
              <div className="flex items-center gap-space-sm p-space-md rounded-xl bg-success-bg text-success-ink mb-space-lg shadow-sm">
                <span className="material-symbols-outlined text-[20px] text-success-ink shrink-0">
                  check_circle
                </span>
                <span className="font-body text-body font-medium text-success-ink">
                  Tautan baru terkirim.
                </span>
              </div>
            )}

            {/* Success Alert - Email terverifikasi */}
            {isSuccess && (
              <div className="flex items-center gap-space-sm p-space-md rounded-xl bg-success-bg text-success-ink mb-space-md shadow-sm">
                <span className="material-symbols-outlined text-[20px] text-success-ink shrink-0">
                  check_circle
                </span>
                <span className="font-body text-body font-medium text-success-ink">
                  Email terverifikasi.
                </span>
              </div>
            )}

            {/* Error Alert - Tautan tidak valid */}
            {phase.kind === "invalid" && (
              <div className="flex items-center gap-space-sm p-space-md rounded-xl bg-danger-bg text-danger mb-space-md shadow-sm">
                <span className="material-symbols-outlined text-[20px] text-danger shrink-0">
                  error
                </span>
                <span className="font-body text-body font-medium text-danger">
                  Tautan tidak valid atau sudah kedaluwarsa.
                </span>
              </div>
            )}

            {/* Rate Limited Alert */}
            {isRateLimited && (
              <div className="flex items-center gap-space-sm p-space-md rounded-xl bg-warning-bg text-warning-ink mb-space-md shadow-sm">
                <span className="material-symbols-outlined text-[20px] text-warning-ink shrink-0">
                  warning
                </span>
                <span className="font-body text-body font-medium text-warning-ink">
                  Terlalu banyak permintaan. Coba lagi nanti.
                </span>
              </div>
            )}

            {/* Resend Error Alert */}
            {resendError && (
              <div className="flex items-center gap-space-sm p-space-md rounded-xl bg-danger-bg text-danger mb-space-md shadow-sm">
                <span className="material-symbols-outlined text-[20px] text-danger shrink-0">
                  error
                </span>
                <span className="font-body text-body font-medium text-danger">
                  {resendError}
                </span>
              </div>
            )}

            {/* Primary Button & Countdown */}
            <div className="flex flex-col gap-space-2">
              {isSuccess ? (
                <Button
                  className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-h4 text-h4 font-semibold flex items-center justify-center shadow-sm transition-colors"
                  onClick={() => router.push(successTarget(phase.accountType))}
                >
                  {phase.accountType === "ORGANIZER" && sessionAccountType === "ORGANIZER"
                    ? "Lanjut unggah dokumen"
                    : "Masuk"}
                </Button>
              ) : phase.kind === "error" && initialToken ? (
                <Button
                  className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-h4 text-h4 font-semibold flex items-center justify-center shadow-sm transition-colors"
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
                <form noValidate onSubmit={handleResend} className="w-full">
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
                    id="resend-btn"
                    className={`w-full h-11 rounded-xl font-h4 text-h4 font-semibold flex items-center justify-center transition-colors duration-200 ${resendDisabled ? "bg-cat-lainnya-bg text-text-subtle cursor-not-allowed" : "bg-primary-container text-on-primary hover:bg-primary-hover active:bg-primary-ink"}`}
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
                      <>
                        {resendDisabled ? (
                          <span id="resend-text" className="flex items-center gap-space-sm">
                            Kirim ulang dalam <span id="countdown-timer" className="">{formatCountdown(cooldown)}</span>
                          </span>
                        ) : (
                          resendLabel
                        )}
                      </>
                    )}
                  </Button>
                </form>
              ) : null}
            </div>

            {/* Ghost link */}
            {!isSuccess ? (
              <div className="flex justify-center mb-space-2xl">
                <Link
                  href="/login"
                  className="font-h4 text-body text-primary-ink font-semibold hover:underline flex items-center gap-space-xs py-space-xs"
                >
                  <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                  Ke halaman masuk
                </Link>
              </div>
            ) : null}
          </div>

          {/* Variant frames */}
          <div className="flex flex-col w-full gap-space-2xl pt-space-lg">
            {/* Variant: SIAP KIRIM ULANG */}
            <div className="flex flex-col w-full p-space-lg rounded-xl bg-surface-container-lowest shadow-sm">
              <span className="font-label text-label uppercase tracking-wider text-text-subtle mb-space-md">
                VARIAN: SIAP KIRIM ULANG
              </span>
              <p className="font-body text-xs text-[#475569]">
                Ketika timer 45 detik selesai, aksi menjadi aktif:
              </p>
              <Button
                className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-h4 text-h4 font-semibold flex items-center justify-center shadow-sm transition-colors"
                type="button"
              >
                Kirim ulang
              </Button>
            </div>

            {/* Variant: BERHASIL */}
            <div className="flex flex-col w-full p-space-lg rounded-xl bg-surface-container-lowest shadow-sm">
              <span className="font-label text-label uppercase tracking-wider text-text-subtle mb-space-md">
                VARIAN: BERHASIL
              </span>
              <div className="flex items-center gap-space-sm p-space-md rounded-xl bg-success-bg text-success-ink mb-space-md shadow-sm">
                <span className="material-symbols-outlined text-[20px] text-success-ink shrink-0">
                  check_circle
                </span>
                <span className="font-body text-body font-medium text-success-ink">
                  Email terverifikasi.
                </span>
              </div>
              <Button
                className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-h4 text-h4 font-semibold flex items-center justify-center shadow-sm transition-colors"
                type="button"
              >
                Masuk
              </Button>
            </div>

            {/* Variant: TAUTAN TIDAK VALID */}
            <div className="flex flex-col w-full p-space-lg rounded-xl bg-surface-container-lowest shadow-sm">
              <span className="font-label text-label uppercase tracking-wider text-text-subtle mb-space-md">
                VARIAN: TAUTAN TIDAK VALID
              </span>
              <div className="flex items-center gap-space-sm p-space-md rounded-xl bg-danger-bg text-danger mb-space-md shadow-sm">
                <span className="material-symbols-outlined text-[20px] text-danger shrink-0">
                  error
                </span>
                <span className="font-body text-body font-medium text-danger">
                  Tautan tidak valid atau sudah kedaluwarsa.
                </span>
              </div>
              <Button
                className="w-full h-11 rounded-xl bg-primary-container hover:bg-primary-hover active:bg-primary-ink text-on-primary font-h4 text-h4 font-semibold flex items-center justify-center shadow-sm transition-colors"
                type="button"
              >
                Kirim tautan baru
              </Button>
            </div>

            {/* Variant: TERLALU SERING */}
            <div className="flex flex-col w-full p-space-lg rounded-xl bg-surface-container-lowest shadow-sm">
              <span className="font-label text-label uppercase tracking-wider text-text-subtle mb-space-md">
                VARIAN: TERLALU SERING
              </span>
              <div className="flex items-center gap-space-sm p-space-md rounded-xl bg-warning-bg text-warning-ink mb-space-md shadow-sm">
                <span className="material-symbols-outlined text-[20px] text-warning-ink shrink-0">
                  warning
                </span>
                <span className="font-body text-body font-medium text-warning-ink">
                  Terlalu banyak permintaan. Coba lagi nanti.
                </span>
              </div>
              <Button
                className="w-full h-11 rounded-xl bg-cat-lainnya-bg text-text-subtle font-h4 text-h4 font-semibold flex items-center justify-center cursor-not-allowed transition-colors"
                disabled
                type="button"
              >
                Kirim ulang dalam 02:00
              </Button>
            </div>
          </div>
        </main>
      </section>
    </main>
  );
}
