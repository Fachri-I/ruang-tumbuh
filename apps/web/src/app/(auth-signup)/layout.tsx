import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PwaRegistrar } from "@/features/pwa/components/pwa-registrar";

/** Halaman signup tidak diindeks (FRONTEND 10.2). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Layout halaman signup (P-03) - tanpa AuthSplitLayout karena punya desain split sendiri. */
export default function AuthSignupLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <PwaRegistrar enabled={process.env.NODE_ENV === "production"} />
    </>
  );
}