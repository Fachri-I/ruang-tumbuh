import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordView } from "@/features/auth/components/reset-password-view";

export const metadata: Metadata = {
  title: "Atur kata sandi baru",
  robots: { index: false, follow: false },
};

/**
 * P-07 (FRONTEND 3.1): publik, CSR dengan token dari query. Split layout
 * seperti P-04/P-05/P-06:
 * - Panel kiri (lg:block): bg-primary-container, brand + headline
 * - Panel kanan: bg-canvas, card bg-surface rounded-[16px] p-8 shadow-sm
 *
 * Mobile: single column dengan fixed header (back arrow + logo + avatar),
 * card styling ditangani di ResetPasswordView (lg:hidden section).
 */
export default function ResetPasswordPage() {
  return (
    <main className="relative min-h-[100dvh] flex">
      {/* LEFT PANEL - Solid primary container with brand (hidden on mobile < 900px) */}
      <aside
        className="hidden lg:flex flex-col justify-between overflow-hidden bg-primary-container p-8 lg:p-14 lg:col-span-5 xl:col-span-5 text-on-primary min-h-[100dvh] select-none"
      >
        {/* Decorative Ambient Glow Circles */}
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-on-primary/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-primary-hover/40 blur-2xl"
          aria-hidden="true"
        />

        {/* Top Logo / Brand Header */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface shadow-sm"
          >
            <span className="font-display font-extrabold text-h3 text-primary-container leading-none">
              R
            </span>
          </div>
          <span className="font-h2 text-h3 font-bold tracking-tight text-on-primary">
            Ruang Tumbuh
          </span>
        </div>

        {/* Mid: Hero Headline Display */}
        <div className="relative z-10 my-16 lg:my-0 max-w-md">
          <h2 className="font-display text-display font-extrabold text-on-primary tracking-tight leading-[44px]">
            Tumbuh bersama kegiatan kampus
          </h2>
        </div>

        {/* Bottom: Copyright / Legal */}
        <div className="relative z-10">
          <p className="font-body text-small text-on-primary/80">
            © Ruang Tumbuh. Platform kegiatan kampus terpadu.
          </p>
        </div>
      </aside>

      {/* RIGHT PANEL - Reset Password Card */}
      <section
        className="flex flex-col items-center justify-center bg-canvas p-6 sm:p-10 lg:p-16 lg:col-span-7 xl:col-span-7 min-h-[100dvh]"
      >
        <div className="w-full max-w-[420px] flex flex-col">
          {/* Mobile Fixed Header */}
          <header className="lg:hidden fixed top-0 w-full max-w-[375px] z-50 bg-canvas/80 backdrop-blur-xl pt-safe">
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
                  <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center shrink-0">
                    <span className="font-h4 text-h4 font-bold text-on-primary leading-none">
                      R
                    </span>
                  </div>
                  <span className="font-h4 text-h4 font-bold text-text tracking-tight truncate max-w-[150px]">
                    Ruang Tumbuh
                  </span>
                </div>
              </div>
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-on-primary text-[18px]">
                  person
                </span>
              </div>
            </div>
          </header>

          <main className="flex-1 flex flex-col w-full pt-16">
            <Suspense
              fallback={
                <section className="w-full max-w-[420px] bg-surface rounded-[16px] p-8 shadow-sm">
                  <h1 className="font-bold text-[#0F172A] text-[28px] leading-9 mb-6">
                    Atur kata sandi baru
                  </h1>
                  <p role="status" className="font-body text-sm text-[#64748B]">
                    Memeriksa tautan...
                  </p>
                </section>
              }
            >
              <ResetPasswordView />
            </Suspense>

            {/* Footer for small screens */}
            <div className="lg:hidden mt-8 text-center">
              <p className="font-body text-xs text-[#64748B]">
                © Ruang Tumbuh. Platform kegiatan kampus terpadu.
              </p>
            </div>
          </main>
        </div>
      </section>
    </main>
  );
}
