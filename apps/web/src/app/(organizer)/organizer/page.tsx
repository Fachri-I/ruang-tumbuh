import type { Metadata } from "next";
import { OrganizerDashboardView } from "@/features/organizer-dashboard/components/organizer-dashboard-view";

export const metadata: Metadata = {
  title: "Dasbor penyelenggara",
  description: "Pantau acara, pendaftar, dan seleksi organisasi Anda.",
  robots: { index: false, follow: false },
};

/** P-19 (FRONTEND 3.1): ringkasan dimuat klien lewat A-23. */
export default function OrganizerDashboardPage() {
  return <OrganizerDashboardView />;
}
