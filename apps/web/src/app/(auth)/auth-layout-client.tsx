"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AuthSplitLayout } from "@/components/layout/auth-split-layout";

/** Client wrapper untuk AuthSplitLayout yang membutuhkan usePathname. */
export function AuthLayoutClient({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // Tentukan variant berdasarkan pathname
  const isForgotPassword = pathname === "/forgot-password";
  const isResetPassword = pathname === "/reset-password";

  return (
    <AuthSplitLayout
      leftPanel={isResetPassword ? "building" : "simple"}
      showBackButton={isForgotPassword || isResetPassword}
    >
      {children}
    </AuthSplitLayout>
  );
}