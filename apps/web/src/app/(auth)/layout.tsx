import type { Metadata } from "next";
import { AuthLayoutClient } from "./auth-layout-client";
import { PwaRegistrar } from "@/features/pwa/components/pwa-registrar";

/** Halaman auth tidak diindeks (FRONTEND 10.2). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Layout halaman auth publik (P-03 sampai P-07). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AuthLayoutClient>{children}</AuthLayoutClient>
      <PwaRegistrar enabled={process.env.NODE_ENV === "production"} />
    </>
  );
}