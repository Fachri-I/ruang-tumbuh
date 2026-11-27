import type { Metadata } from "next";
import { ErrorScreen } from "@/components/feedback/system-screens";

export const metadata: Metadata = {
  title: "Terjadi kesalahan",
  robots: { index: false, follow: false },
};

/** Halaman 500 mandiri; `app/error.tsx` memakai layar yang sama dengan `reset`. */
export default function SystemErrorPage() {
  return <ErrorScreen />;
}
