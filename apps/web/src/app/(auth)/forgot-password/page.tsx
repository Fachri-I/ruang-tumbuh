import type { Metadata } from "next";
import { ForgotPasswordView } from "@/features/auth/components/forgot-password-view";

export const metadata: Metadata = {
  title: "Lupa kata sandi",
  robots: { index: false, follow: false },
};

/**
 * P-06 (FRONTEND 3.1): publik dan statis. Halaman tidak membaca cookie sesi
 * agar dapat dirender statis; A-08 sendiri tidak mengungkap status akun.
 */
export default function ForgotPasswordPage() {
  return <ForgotPasswordView />;
}
