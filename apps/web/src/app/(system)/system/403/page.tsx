import type { Metadata } from "next";
import { ResponsiveSystemScreen, ForbiddenScreen, DesktopForbiddenScreen } from "@/components/feedback/system-screens";

export const metadata: Metadata = {
  title: "Anda tidak memiliki akses",
  robots: { index: false, follow: false },
};

/** Dipakai `handleGlobalError` saat API menjawab `403 FORBIDDEN` (6.3). */
export default function SystemForbiddenPage() {
  return (
    <ResponsiveSystemScreen
      mobile={<ForbiddenScreen />}
      desktop={<DesktopForbiddenScreen />}
    />
  );
}