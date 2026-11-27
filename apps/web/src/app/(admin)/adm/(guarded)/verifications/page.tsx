import type { Metadata } from "next";
import { VerificationQueueView } from "@/features/admin-verifications/components/verification-queue-view";

export const metadata: Metadata = {
  title: "Antrean verifikasi",
  description: "Tinjau berkas legalitas organisasi mitra kampus.",
  robots: { index: false, follow: false },
};

/** P-15 (FRONTEND 3.1): antrean dimuat klien lewat A-38. */
export default function AdminVerificationsPage() {
  return <VerificationQueueView />;
}
