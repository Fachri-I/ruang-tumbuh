import type { Metadata } from "next";
import { ForgotPasswordView } from "@/features/auth/components/forgot-password-view";

export const metadata: Metadata = {
  title: "Lupa kata sandi",
  robots: { index: false, follow: false },
};

/**
 * P-06 (FRONTEND 3.1): publik dan statis. Split layout seperti P-04/P-05:
 * - Panel kiri (lg:block): solid primary bg-[#2563EB], brand + headline
 * - Panel kanan: canvas bg-[#F8FAFC], card putih max-w-[420px] rounded-2xl
 *
 * Mobile: single column dengan fixed header (back arrow + logo + avatar),
 * card styling ditangani di ForgotPasswordView (lg:hidden section).
 */
export default function ForgotPasswordPage() {
  return (
    <main className="relative min-h-[100dvh] flex">
      {/* LEFT PANEL - Solid primary blue with brand (hidden on mobile < 900px) */}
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

      {/* RIGHT PANEL - Forgot Password Card */}
      <section className="flex-1 bg-[#F8FAFC] flex flex-col justify-center items-center p-6 md:p-12 lg:p-16 relative min-h-[100dvh]">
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
                  <span className="font-h4 text-h4 font-bold text-on-primary leading-none">R</span>
                </div>
                <span className="font-h4 text-h4 font-bold text-text tracking-tight truncate max-w-[150px]">
                  Ruang Tumbuh
                </span>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col w-full">
          <ForgotPasswordView />

          {/* Footer for small screens */}
          <div className="lg:hidden mt-8 text-center">
            <p className="font-body text-xs text-[#64748B]">
              © Ruang Tumbuh. Platform kegiatan kampus terpadu.
            </p>
          </div>
        </main>
      </section>
    </main>
  );
}
