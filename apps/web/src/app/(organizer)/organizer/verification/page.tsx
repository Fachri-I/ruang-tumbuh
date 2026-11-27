import type { Metadata } from "next";
import { VerificationView } from "@/features/organizer-verification/components/verification-view";

export const metadata: Metadata = {
  title: "Verifikasi organisasi",
  description:
    "Unggah dan pantau status verifikasi dokumen legalitas organisasi Anda.",
  robots: { index: false, follow: false },
};

/** P-11 (FRONTEND 3.1): status verifikasi dimuat klien lewat A-20. */
export default function OrganizerVerificationPage() {
  return <VerificationView />;
}
