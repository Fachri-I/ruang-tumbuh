import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PwaRegistrar } from "@/features/pwa/components/pwa-registrar";

/** Halaman login tidak diindeks (FRONTEND 10.2). */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Layout halaman login (P-04) - tanpa AuthSplitLayout karena punya desain split sendiri. */
export default function AuthLoginLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <PwaRegistrar enabled={process.env.NODE_ENV === "production"} />
    </>
  );
}