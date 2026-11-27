import type { Metadata } from "next";
import { TicketView } from "@/features/registrations/components/ticket-view";

export const metadata: Metadata = {
  title: "E-tiket",
  description: "Tiket partisipasi kegiatan kampus Anda.",
  robots: { index: false, follow: false },
};

/**
 * P-09 (FRONTEND 3.1): tiket dimuat klien lewat A-17. ID tidak sah dan
 * pendaftaran milik akun lain tampil sebagai state "tiket tidak ditemukan".
 */
export default async function TicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <TicketView registrationId={id} />;
}
