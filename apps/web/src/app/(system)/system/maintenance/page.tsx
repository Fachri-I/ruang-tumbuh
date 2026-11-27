import type { Metadata } from "next";
import { MaintenanceScreen } from "@/components/feedback/system-screens";

export const metadata: Metadata = {
  title: "Sedang dalam perawatan",
  robots: { index: false, follow: false },
};

/** Target rewrite proxy saat `MAINTENANCE_MODE=1` (status 503). */
export default function SystemMaintenancePage() {
  return <MaintenanceScreen />;
}
