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
 * - Panel kiri (lg:block): solid primary bg-[#2563EB], brand + headline
 * - Panel kanan: canvas bg-[#F8FAFC], card putih max-w-[420px] rounded-[16px]
 */
export default function ResetPasswordPage() {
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

      {/* RIGHT PANEL - Reset Password Card */}
      <section className="flex-1 bg-[#F8FAFC] flex flex-col justify-center items-center p-6 md:p-12 lg:p-16 relative min-h-[100dvh]">
        {/* Mobile Brand Header (Visible only on small viewports) */}
        <div className="lg:hidden flex items-center gap-2.5 mb-8 self-center">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shadow-sm">
            <span className="font-display font-extrabold text-white text-lg leading-none">R</span>
          </div>
          <span className="font-display font-bold text-[#0F172A] text-xl tracking-tight">Ruang Tumbuh</span>
        </div>

        <Suspense
          fallback={
            <section className="w-full max-w-[420px] bg-white rounded-[16px] p-8 shadow-sm">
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
      </section>
    </main>
  );
}