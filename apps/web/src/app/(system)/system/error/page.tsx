import type { Metadata } from "next";
import { ResponsiveSystemScreen, ErrorScreen, DesktopErrorScreen } from "@/components/feedback/system-screens";

export const metadata: Metadata = {
  title: "Terjadi kesalahan",
  robots: { index: false, follow: false },
};

/** Halaman 500 mandiri; `app/error.tsx` memakai layar yang sama dengan `reset`. */
export default function SystemErrorPage() {
  return (
    <ResponsiveSystemScreen
      mobile={<ErrorScreen />}
      desktop={<DesktopErrorScreen />}
    />
  );
}