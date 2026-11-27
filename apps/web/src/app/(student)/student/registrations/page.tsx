import type { Metadata } from "next";
import { RegistrationsView } from "@/features/registrations/components/registrations-view";

export const metadata: Metadata = {
  title: "Pendaftaran saya",
  description:
    "Riwayat pendaftaran kegiatan kampus Anda beserta tiket partisipasi.",
  robots: { index: false, follow: false },
};

/** P-08 (FRONTEND 3.1): data pendaftaran dimuat klien lewat A-16. */
export default function RegistrationsPage() {
  return <RegistrationsView />;
}
