import type { Metadata } from "next";
import { ForgotPasswordView } from "@/features/auth/components/forgot-password-view";

export const metadata: Metadata = {
  title: "Lupa kata sandi",
  robots: { index: false, follow: false },
};

/**
 * P-06 (FRONTEND 3.1): publik dan statis.
 *
 * Shell split layout (panel kiri + header mobile) disediakan `AuthSplitLayout`
 * lewat `app/(auth)/layout.tsx`, sehingga halaman ini hanya merender isi kartu.
 * Desain: `docs/design-stitch/mahasiswa/P-06_lupa-kata-sandi/desktop/index.html`.
 */
export default function ForgotPasswordPage() {
  return <ForgotPasswordView />;
}
