import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthSplitLayout } from "@/components/layout/auth-split-layout";
import { PwaRegistrar } from "@/features/pwa/components/pwa-registrar";

/** Halaman auth tidak diindeks (FRONTEND 10.2). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Layout halaman auth publik (P-03 sampai P-07). */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AuthSplitLayout>{children}</AuthSplitLayout>
      <PwaRegistrar enabled={process.env.NODE_ENV === "production"} />
    </>
  );
}
