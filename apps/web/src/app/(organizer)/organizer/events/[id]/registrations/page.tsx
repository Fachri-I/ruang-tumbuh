import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UuidSchema } from "@ruang-tumbuh/shared";
import { OrganizerRegistrantsView } from "@/features/registrants/components/organizer-registrants-view";

export const metadata: Metadata = {
  title: "Pendaftar acara",
  description: "Kelola seleksi dan pantau pendaftar acara organisasi Anda.",
  robots: { index: false, follow: false },
};

/** P-14 (FRONTEND 3.1): pendaftar dimuat klien lewat A-31. */
export default async function OrganizerRegistrantsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!UuidSchema.safeParse(id).success) notFound();

  return <OrganizerRegistrantsView eventId={id} />;
}
