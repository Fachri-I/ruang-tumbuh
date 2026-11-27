import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UuidSchema } from "@ruang-tumbuh/shared";
import { EventWizardView } from "@/features/organizer-events/components/event-wizard-view";
import type { WizardStep } from "@/features/organizer-events/field-step-map";

export const metadata: Metadata = {
  title: "Edit acara",
  description:
    "Perbarui informasi, jadwal, kuota, dan form pendaftaran acara Anda.",
  robots: { index: false, follow: false },
};

/** `?step=N` dipertahankan setelah draf pertama dibuat (FRONTEND 5.5). */
function parseStep(value: string | string[] | undefined): WizardStep {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw);

  return parsed === 2 || parsed === 3 || parsed === 4 ? parsed : 1;
}

export default async function EditOrganizerEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string | string[] }>;
}) {
  const { id } = await params;

  if (!UuidSchema.safeParse(id).success) notFound();

  const { step } = await searchParams;

  return <EventWizardView eventId={id} initialStep={parseStep(step)} />;
}
