import type { Metadata } from "next";
import { AdminAnalyticsView } from "@/features/admin-analytics/components/admin-analytics-view";

export const metadata: Metadata = {
  title: "Analitik",
  description:
    "Tinjauan pertumbuhan akun dan aktivitas pendaftaran platform Ruang Tumbuh.",
  robots: { index: false, follow: false },
};

/** P-17 (FRONTEND 3.1): analitik dimuat klien lewat A-42. */
export default function AdminAnalyticsPage() {
  return <AdminAnalyticsView />;
}
