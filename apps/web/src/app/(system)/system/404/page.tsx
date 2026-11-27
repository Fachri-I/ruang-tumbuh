import type { Metadata } from "next";
import { NotFoundScreen } from "@/components/feedback/system-screens";

export const metadata: Metadata = {
  title: "Halaman tidak ditemukan",
  robots: { index: false, follow: false },
};

/** Target rewrite proxy untuk 404 (FRONTEND 3.2/3.3). */
export default function SystemNotFoundPage() {
  return <NotFoundScreen />;
}
