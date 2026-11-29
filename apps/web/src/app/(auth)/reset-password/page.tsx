import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordView } from "@/features/auth/components/reset-password-view";

export const metadata: Metadata = {
  title: "Atur kata sandi baru",
  robots: { index: false, follow: false },
};

/**
 * P-07 (FRONTEND 3.1): publik, CSR dengan token dari query.
 *
 * Shell split layout (panel kiri + header mobile) disediakan `AuthSplitLayout`
 * lewat `app/(auth)/layout.tsx`, sehingga halaman ini hanya merender isi kartu.
 * Desain: `docs/design-stitch/mahasiswa/P-07_reset-kata-sandi/desktop/index.html`.
 */
export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <section className="w-full bg-surface rounded-[16px] p-8 shadow-sm">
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
  );
}
