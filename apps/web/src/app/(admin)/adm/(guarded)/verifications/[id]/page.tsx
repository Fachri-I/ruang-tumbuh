import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UuidSchema } from "@ruang-tumbuh/shared";
import { VerificationDetailView } from "@/features/admin-verifications/components/verification-detail-view";

export const metadata: Metadata = {
  title: "Review verifikasi",
  description: "Tinjau pengajuan verifikasi organisasi.",
  robots: { index: false, follow: false },
};

/** P-16 (FRONTEND 3.1): detail dimuat klien lewat A-39. */
export default async function AdminVerificationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!UuidSchema.safeParse(id).success) notFound();

  return <VerificationDetailView verificationId={id} />;
}
