"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AuthSplitLayout } from "@/components/layout/auth-split-layout";

/** Client wrapper untuk AuthSplitLayout yang membutuhkan usePathname. */
export function AuthLayoutClient({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // Semua halaman auth (P-03 sampai P-07) pakai building layout (gradien + ilustrasi gedung mirip P-04 login)
  // Desktop: split layout dengan panel kiri building illustration
  // Mobile: card dengan ilustrasi per halaman (keyvault/observatory)
  const isForgotPassword = pathname === "/forgot-password";
  const isResetPassword = pathname === "/reset-password";
  const isVerifyEmail = pathname === "/verify-email";

  // SEMUA halaman auth pakai building layout
  const leftPanel = "building";
  const showMobileLayout = true;

  return (
    <AuthSplitLayout
      leftPanel={leftPanel}
      showBackButton={showMobileLayout}
      showHelpLink={showMobileLayout}
      hideMobileHeader={false}
      // Mobile title/subtitle/illustration per halaman
      mobileTitle={isVerifyEmail
        ? "Verifikasi email Anda dulu"
        : isForgotPassword || isResetPassword
          ? "Atur kata sandi baru"
          : undefined}
      mobileSubtitle={isVerifyEmail
        ? "Kami telah mengirimkan tautan verifikasi ke alamat email Anda. Silakan periksa kotak masuk atau spam Anda."
        : isForgotPassword || isResetPassword
          ? "Masukkan kata sandi baru untuk akun Anda."
          : undefined}
      mobileIllustration={isForgotPassword
        ? "keyvault"
        : isResetPassword
          ? "observatory"
          : "keyvault"}
    >
      {children}
    </AuthSplitLayout>
  );
}